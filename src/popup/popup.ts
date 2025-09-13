// Popup script
document.addEventListener('DOMContentLoaded', () => {
  const statusElement = document.getElementById('status') as HTMLElement;
  const openOptionsButton = document.getElementById(
    'openOptions'
  ) as HTMLButtonElement;
  const refreshStatusButton = document.getElementById(
    'refreshStatus'
  ) as HTMLButtonElement;

  // Check if extension is active on current tab
  async function checkStatus() {
    try {
      const [tab] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });

      if (tab.id) {
        chrome.tabs.sendMessage(
          tab.id,
          { type: 'CHECK_STATUS' },
          (response) => {
            if (chrome.runtime.lastError) {
              // Extension not active on this tab
              statusElement.textContent = 'Extension Inactive';
              statusElement.className = 'status inactive';
            } else if (response?.isActive) {
              statusElement.textContent = 'Extension Active';
              statusElement.className = 'status active';
            } else {
              statusElement.textContent = 'Extension Inactive';
              statusElement.className = 'status inactive';
            }
          }
        );
      }
    } catch (error) {
      console.error('Error checking status:', error);
      statusElement.textContent = 'Extension Inactive';
      statusElement.className = 'status inactive';
    }
  }

  // Open options page
  openOptionsButton.addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });

  // Refresh status
  refreshStatusButton.addEventListener('click', () => {
    checkStatus();
  });

  // Initial status check
  checkStatus();
});
