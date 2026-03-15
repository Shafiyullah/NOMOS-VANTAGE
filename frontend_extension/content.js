let isBlocked = false;
let overlayDiv = null;

// Track the bound listener reference so it can be perfectly removed later
let boundKillEvent = null;

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "block_ui") {
        if (request.message === "REVERT_COMPLETE") {
            const agentMsg = document.getElementById("nomos-agent-msg");
            if (agentMsg) {
                agentMsg.innerText = "✅ Infrastructure Secured. Access Restored.";
                agentMsg.style.color = "#4ade80";
            }
            setTimeout(() => { fadeOutAndReleaseLock(); }, 2000);
        } else {
            triggerAROverlay(request.message);
        }
    }
    return true;
});

function triggerAROverlay(message) {
    if (isBlocked) return;
    isBlocked = true;

    overlayDiv = document.createElement("div");
    
    // Glassmorphic Base Setup
    overlayDiv.style.position = "fixed";
    overlayDiv.style.top = "0";
    overlayDiv.style.left = "0";
    overlayDiv.style.width = "100vw";
    overlayDiv.style.height = "100vh";
    overlayDiv.style.backgroundColor = "rgba(15, 23, 42, 0.75)"; // Dark slate transparent
    overlayDiv.style.backdropFilter = "blur(16px)"; // The frosted glass effect
    overlayDiv.style.webkitBackdropFilter = "blur(16px)";
    overlayDiv.style.zIndex = "2147483647";
    overlayDiv.style.display = "flex";
    overlayDiv.style.flexDirection = "column";
    overlayDiv.style.alignItems = "center";
    overlayDiv.style.justifyContent = "center";
    overlayDiv.style.color = "white";
    overlayDiv.style.fontFamily = "'Inter', system-ui, -apple-system, sans-serif";
    overlayDiv.style.pointerEvents = "all";
    
    // Entrance Micro-animation
    overlayDiv.style.opacity = "0";
    overlayDiv.style.transition = "opacity 0.4s cubic-bezier(0.4, 0, 0.2, 1)";
    
    // Main Container Box (The 'Glass' Pane)
    const contentBox = document.createElement("div");
    contentBox.style.backgroundColor = "rgba(30, 41, 59, 0.7)";
    contentBox.style.border = "1px solid rgba(255, 255, 255, 0.1)";
    contentBox.style.borderRadius = "16px";
    contentBox.style.padding = "3rem 4rem";
    contentBox.style.boxShadow = "0 25px 50px -12px rgba(0, 0, 0, 0.5), 0px 0px 0px 1px rgba(239, 68, 68, 0.3) inset";
    contentBox.style.display = "flex";
    contentBox.style.flexDirection = "column";
    contentBox.style.alignItems = "center";
    contentBox.style.maxWidth = "800px";
    contentBox.style.transform = "translateY(20px)";
    contentBox.style.transition = "transform 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)";
    
    const header = document.createElement("h1");
    header.innerText = "Security Intervention";
    header.style.fontSize = "2.5rem";
    header.style.fontWeight = "800";
    header.style.margin = "0 0 1rem 0";
    header.style.background = "linear-gradient(to right, #f87171, #ef4444)";
    header.style.webkitBackgroundClip = "text";
    header.style.webkitTextFillColor = "transparent";
    header.style.letterSpacing = "-0.025em";

    const detailMsg = document.createElement("p");

    // Parse the Z3 proof string output if present
    let mainText = message;
    let proofText = "";
    if (message && message.includes("[PROOF TRACE]:")) {
        const parts = message.split("[PROOF TRACE]:");
        mainText = parts[0].trim();
        proofText = parts[1].trim();
    }

    detailMsg.innerText = mainText;
    detailMsg.style.fontSize = "1.25rem";
    detailMsg.style.color = "#cbd5e1";
    detailMsg.style.lineHeight = "1.5";
    detailMsg.style.textAlign = "center";
    detailMsg.style.margin = "0";

    const agentMsg = document.createElement("div");
    agentMsg.id = "nomos-agent-msg";
    agentMsg.innerHTML = `<span style="display:inline-block; width:10px; height:10px; background-color:#38bdf8; border-radius:50%; margin-right:10px; box-shadow: 0 0 10px #38bdf8; animation: pulse 2s infinite;"></span> Agent actively reverting unsafe configuration...`;
    agentMsg.style.marginTop = "2.5rem";
    agentMsg.style.fontSize = "1rem";
    agentMsg.style.color = "#60a5fa";
    agentMsg.style.display = "flex";
    agentMsg.style.alignItems = "center";
    agentMsg.style.fontWeight = "500";
    
    // Inject the CSS pulse animation for the agent status indicator
    const styleEl = document.createElement("style");
    styleEl.innerHTML = `@keyframes pulse { 0% { opacity: 1; transform: scale(1); } 50% { opacity: 0.5; transform: scale(1.2); } 100% { opacity: 1; transform: scale(1); } }`;
    document.head.appendChild(styleEl);

    const overrideBtn = document.createElement("button");
    overrideBtn.innerText = "Dismiss Warning";
    overrideBtn.style.marginTop = "3rem";
    overrideBtn.style.padding = "0.75rem 2rem";
    overrideBtn.style.backgroundColor = "transparent";
    overrideBtn.style.border = "1px solid rgba(239, 68, 68, 0.5)";
    overrideBtn.style.borderRadius = "8px";
    overrideBtn.style.color = "#ef4444";
    overrideBtn.style.fontSize = "0.9rem";
    overrideBtn.style.fontWeight = "600";
    overrideBtn.style.cursor = "pointer";
    overrideBtn.style.transition = "all 0.2s ease";
    
    overrideBtn.onmouseover = () => {
        overrideBtn.style.backgroundColor = "rgba(239, 68, 68, 0.1)";
        overrideBtn.style.borderColor = "#ef4444";
    };
    overrideBtn.onmouseleave = () => {
        overrideBtn.style.backgroundColor = "transparent";
        overrideBtn.style.borderColor = "rgba(239, 68, 68, 0.5)";
    };

    overrideBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        fadeOutAndReleaseLock();
    });

    contentBox.appendChild(header);
    contentBox.appendChild(detailMsg);

    if (proofText) {
         const proofContainer = document.createElement("div");
         proofContainer.style.marginTop = "2rem";
         proofContainer.style.padding = "1.25rem";
         proofContainer.style.backgroundColor = "rgba(15, 23, 42, 0.8)";
         proofContainer.style.border = "1px solid rgba(51, 65, 85, 0.8)";
         proofContainer.style.borderRadius = "8px";
         proofContainer.style.width = "100%";
         proofContainer.style.boxSizing = "border-box";

         const proofTitle = document.createElement("div");
         proofTitle.innerText = "MATHEMATICAL PROOF TRACE (Z3)";
         proofTitle.style.color = "#64748b";
         proofTitle.style.fontSize = "0.75rem";
         proofTitle.style.fontWeight = "700";
         proofTitle.style.letterSpacing = "0.05em";
         proofTitle.style.marginBottom = "0.75rem";

         const proofCode = document.createElement("code");
         proofCode.innerText = proofText;
         proofCode.style.color = "#f87171";
         proofCode.style.fontFamily = "'Fira Code', 'Courier New', monospace";
         proofCode.style.fontSize = "0.9rem";
         proofCode.style.whiteSpace = "pre-wrap";
         proofCode.style.display = "block";

         proofContainer.appendChild(proofTitle);
         proofContainer.appendChild(proofCode);
         contentBox.appendChild(proofContainer);
    }

    contentBox.appendChild(agentMsg);
    contentBox.appendChild(overrideBtn);
    overlayDiv.appendChild(contentBox);

    document.body.appendChild(overlayDiv);

    // Trigger entrance animation
    requestAnimationFrame(() => {
        overlayDiv.style.opacity = "1";
        contentBox.style.transform = "translateY(0)";
    });

    // Capture bound reference to mathematically guarantee cleanup
    boundKillEvent = killEvent.bind(this);
    document.addEventListener("click", boundKillEvent, true);
    document.addEventListener("keydown", boundKillEvent, true);
    document.addEventListener("mousedown", boundKillEvent, true);
    document.addEventListener("wheel", boundKillEvent, { capture: true, passive: false });
}

function fadeOutAndReleaseLock() {
    if (overlayDiv) {
        overlayDiv.style.opacity = "0";
        overlayDiv.children[0].style.transform = "translateY(-20px)"; // Float up on exit
        setTimeout(releaseLock, 400); // Wait for CSS transition
    } else {
        releaseLock();
    }
}

function releaseLock() {
    if (overlayDiv && overlayDiv.parentNode) {
        overlayDiv.parentNode.removeChild(overlayDiv);
    }
    
    // Exact garbage collection of event listeners
    if (boundKillEvent) {
        document.removeEventListener("click", boundKillEvent, true);
        document.removeEventListener("keydown", boundKillEvent, true);
        document.removeEventListener("mousedown", boundKillEvent, true);
        document.removeEventListener("wheel", boundKillEvent, { capture: true, passive: false });
        boundKillEvent = null;
    }
    
    isBlocked = false;
    overlayDiv = null;
}

function killEvent(e) {
    if (isBlocked) {
        e.stopPropagation();
        e.preventDefault();
    }
}
