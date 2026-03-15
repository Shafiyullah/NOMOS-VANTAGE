let logicWs = null;
let currentWsUrl = 'ws://localhost:8000/ws';

// Exponential Backoff State
let reconnectAttempts = 0;
const INITIAL_RECONNECT_MS = 1000;
const MAX_RECONNECT_MS = 30000;

// Recursive Timer State
let isCapturing = false;
let captureTimeoutId = null;

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "reconnect_socket") {
        if (logicWs) {
            logicWs.close();
        } else {
            reconnectAttempts = 0;
            connectToAgentNode(null);
        }
    }
});

// Auto-connect when extension installs or browser starts
chrome.runtime.onInstalled.addListener(() => {
    reconnectAttempts = 0;
    connectToAgentNode(null);
});

chrome.runtime.onStartup.addListener(() => {
    reconnectAttempts = 0;
    connectToAgentNode(null);
});

function connectToAgentNode(targetTabId) {
    if (logicWs && (logicWs.readyState === WebSocket.OPEN || logicWs.readyState === WebSocket.CONNECTING)) return;

    chrome.storage.sync.get(['backendWsUrl'], (result) => {
        if (result.backendWsUrl) currentWsUrl = result.backendWsUrl;

        logicWs = new WebSocket(currentWsUrl);

        logicWs.onopen = () => {
            console.log("[NOMOS] WebSocket Connected.");
            reconnectAttempts = 0; // Reset backoff on success
            chrome.action.setBadgeText({ text: 'ON' });
            chrome.action.setBadgeBackgroundColor({ color: '#22c55e' });

            isCapturing = true;
            scheduleNextFrame();
        };

        logicWs.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                if (data.type === "violation" || data.is_safe === false) {
                    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
                        if (tabs[0]) {
                            chrome.tabs.sendMessage(tabs[0].id, {
                                action: "block_ui",
                                message: data.message || data.violation_message
                            });
                        }
                    });
                }
            } catch (e) {
                console.error("[NOMOS] Parse error:", e);
            }
        };

        logicWs.onclose = () => {
            console.log("[NOMOS] WebSocket Disconnected.");
            isCapturing = false;
            if (captureTimeoutId) clearTimeout(captureTimeoutId);
            
            chrome.action.setBadgeText({ text: 'OFF' });
            chrome.action.setBadgeBackgroundColor({ color: '#94a3b8' });
            
            // Exponential Backoff Algorithm
            let delay = Math.min(INITIAL_RECONNECT_MS * Math.pow(2, reconnectAttempts), MAX_RECONNECT_MS);
            reconnectAttempts++;
            console.log(`[NOMOS] Reconnecting in ${delay}ms (Attempt ${reconnectAttempts})...`);
            
            setTimeout(() => connectToAgentNode(targetTabId), delay);
        };
        
        logicWs.onerror = () => {
             // Let onclose handle the reconnect logic
             logicWs.close();
        };
    });
}

function scheduleNextFrame() {
    if (!isCapturing || !logicWs || logicWs.readyState !== WebSocket.OPEN) return;

    chrome.tabs.captureVisibleTab(null, { format: "jpeg", quality: 60 }, (dataUrl) => {
        if (chrome.runtime.lastError) {
            console.warn("[NOMOS] Capture error:", chrome.runtime.lastError.message);
            // Don't crash the loop on a transient tab error, just retry in 1s
            captureTimeoutId = setTimeout(scheduleNextFrame, 1000);
            return;
        }

        if (dataUrl && logicWs.readyState === WebSocket.OPEN) {
            logicWs.send(dataUrl);
        }

        // Mathematically guarantees the next frame is only scheduled AFTER this one finishes
        captureTimeoutId = setTimeout(scheduleNextFrame, 1000);
    });
}
