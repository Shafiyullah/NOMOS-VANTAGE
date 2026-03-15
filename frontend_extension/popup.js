document.addEventListener('DOMContentLoaded', () => {
    const wsUrlInput = document.getElementById('wsUrl');
    const saveBtn = document.getElementById('saveBtn');
    const statusDiv = document.getElementById('status');

    chrome.storage.sync.get(['backendWsUrl'], (result) => {
        if (result.backendWsUrl) {
            wsUrlInput.value = result.backendWsUrl;
        } else {
            wsUrlInput.value = 'ws://localhost:8000/ws';
        }
    });

    saveBtn.addEventListener('click', () => {
        const newUrl = wsUrlInput.value.trim();

        chrome.storage.sync.set({ backendWsUrl: newUrl }, () => {
            statusDiv.classList.add('show');
            setTimeout(() => {
                statusDiv.classList.remove('show');
            }, 2500);

            chrome.runtime.sendMessage({ action: "reconnect_socket" });
        });
    });
});
