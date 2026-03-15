"use client";

import { useState, useEffect, useRef, useCallback } from 'react';

export default function useLiveAPI() {
  // We now have TWO connections: one to Gemini directly, one to our Logic layer.
  const [isConnected, setIsConnected] = useState(false);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [isViolated, setIsViolated] = useState(false);
  const [violationMessage, setViolationMessage] = useState("");
  const [stream, setStream] = useState(null);
  const [hasCameraPermission, setHasCameraPermission] = useState(true);
  
  // Gemini WS (Direct to Google Cloud)
  const geminiWsRef = useRef(null);
  
  // Logic WS (Local FastAPI Z3 Evaluator)
  const logicWsRef = useRef(null);
  
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  
  // Red Team Anti-Throttling: Switch to setInterval instead of requestAnimationFrame 
  // DEMO REMINDER: Ensure dashboard remains visible on split-screen, or Chrome will pause intervals > 1min
  const captureIntervalRef = useRef(null);
  
  const FPS_LIMIT = 1; // 1 frame per second is safe for the live API limits
  const FRAME_INTERVAL_MS = 1000 / FPS_LIMIT;

  const connect = useCallback(async () => {
    try {
      setHasCameraPermission(true);
      // 1. Get Screen and Microphone streams
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: { cursor: "always" },
        audio: false
      });

      const audioStream = await navigator.mediaDevices.getUserMedia({
        audio: true
      });

      const combinedStream = new MediaStream([
        ...displayStream.getVideoTracks(),
        ...audioStream.getAudioTracks()
      ]);
      
      setStream(combinedStream);
      if (videoRef.current) videoRef.current.srcObject = combinedStream;

      // 2. Initialize Dual Websockets
      connectLogicServer();
      connectGeminiLive();

    } catch (err) {
      console.error("Permission Denied / Stream Error:", err);
      setHasCameraPermission(false);
      setIsConnected(false);
    }
  }, []);

  const connectLogicServer = useCallback(() => {
      // Connect to the local Z3 Logic Evaluator
      const ws = new WebSocket('ws://localhost:8000/logic');
      logicWsRef.current = ws;

      ws.onopen = () => console.log("Logic Node Connected");
      
      ws.onmessage = (event) => {
          try {
              const data = JSON.parse(event.data);
              
              // If Z3 returns an unsafe math state, trigger the AR overlay
              if (data.is_safe === false && data.violation_message) {
                  setIsViolated(true);
                  setViolationMessage(data.violation_message);
                  
                  // Auto-heal the interface after block
                  setTimeout(() => {
                       setIsViolated(false);
                       setViolationMessage("");
                  }, 6000); 
              } else if (data.warning) {
                  console.warn("System Feedback:", data.warning);
              }
          } catch(e) {
              console.error("Logic parsing error:", e);
          }
      };
      
      ws.onclose = () => {
         console.warn("Logic Evaluator Disconnected");
         setIsConnected(false); // Global state tracks the main logic link
      };
  }, []);

  const connectGeminiLive = useCallback(() => {
      // RED TEAM ARCHITECTURE: Connect directly to the Gemini API from the client
      // Note: In a production app, fetch the temporary Session Token from a secure backend layer.
      // For the hackathon, we assume an API key is available or a proxy passes the token down.
      // We simulate the secure proxy passthrough for this refactor demo.
      const API_KEY = process.env.NEXT_PUBLIC_GEMINI_API_KEY || "HACKATHON_DEMO_KEY";
      
      // The current Multimodal Live API endpoint
      const geminiUrl = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContent?key=${API_KEY}`;
      
      const ws = new WebSocket(geminiUrl);
      geminiWsRef.current = ws;

      ws.onopen = () => {
          console.log("Direct Gemini Live Link Established");
          setIsConnected(true);
          
          // Initialize Session with System Instructions and responseSchema enforcement
          ws.send(JSON.stringify({
              setup: {
                  model: "models/gemini-3-flash",
                  systemInstruction: {
                      parts: [{
                          text: "You are the NEURAL PERCEPTION MODULE of NOMOS-VANTAGE. Observe screen input and output strictly formatted JSON detailing the UI state."
                      }]
                  },
                  generationConfig: {
                      responseModalities: ["TEXT"],
                      // Force strict JSON outputs natively in the API to prevent hallucination crashes
                      responseMimeType: "application/json", 
                      responseSchema: {
                          type: "OBJECT",
                          properties: {
                              element_label: {type: "STRING"},
                              action_state: {type: "STRING"},
                              visible_context_variables: {
                                  type: "ARRAY",
                                  items: {type: "STRING"}
                              }
                          }
                      }
                  }
              }
          }));

          startFrameCapture();
      };

      ws.onmessage = (event) => {
         try {
             // 1. Receive strictly formatted JSON block pushed by Google Cloud
             const msg = JSON.parse(event.data);
             if (msg.serverContent && msg.serverContent.modelTurn) {
                 const textPart = msg.serverContent.modelTurn.parts[0].text;
                 
                 console.log("Gemini Evaluated State:", textPart);
                 
                 // 2. Immediately forward this tiny JSON block over to our local Z3 Logic engine for math proofing
                 if (logicWsRef.current && logicWsRef.current.readyState === WebSocket.OPEN) {
                     logicWsRef.current.send(textPart);
                 }
             }
         } catch (e) {
             console.error("Gemini Frame Parse Error", e);
         }
      };

      ws.onclose = () => stopStreaming();
  }, []);

  const startFrameCapture = () => {
    if (!canvasRef.current) {
      canvasRef.current = document.createElement('canvas');
    }

    // Switched to setInterval to prevent requestAnimationFrame sleep throttling when demoing in the background
    if (captureIntervalRef.current) clearInterval(captureIntervalRef.current);
    
    captureIntervalRef.current = setInterval(() => {
        captureAndSendFrame();
    }, FRAME_INTERVAL_MS);
  };

  const captureAndSendFrame = () => {
    // Stop capturing if direct Gemini link drops
    if (!videoRef.current || !canvasRef.current || !geminiWsRef.current || geminiWsRef.current.readyState !== WebSocket.OPEN) {
      return;
    }

    const video = videoRef.current;
    if (video.videoWidth === 0 || video.videoHeight === 0) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    // Draw and downscale slightly for bandwidth speed
    canvas.width = 1280; // Hard cap resolution 
    canvas.height = 720;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const base64Data = canvas.toDataURL('image/jpeg', 0.6).split(",")[1];

    // Push frame bytes directly to Google Cloud over WebSocket
    geminiWsRef.current.send(JSON.stringify({
        realtimeInput: {
            mediaChunks: [{
                mimeType: "image/jpeg",
                data: base64Data
            }]
        }
    }));
  };

  const disconnect = useCallback(() => {
      stopStreaming();
  }, []);

  const stopStreaming = () => {
     if (stream) {
         stream.getTracks().forEach(track => track.stop());
         setStream(null);
     }
     if (captureIntervalRef.current) {
         clearInterval(captureIntervalRef.current);
     }
     if (geminiWsRef.current) geminiWsRef.current.close();
     if (logicWsRef.current) logicWsRef.current.close();
     
     setIsConnected(false);
  };

  useEffect(() => {
      return () => stopStreaming();
  }, []);

  return {
    connect, disconnect, isConnected, isReconnecting,
    isViolated, violationMessage, stream, videoRef, hasCameraPermission
  };
}
