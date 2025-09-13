// Options page script
document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('settingsForm') as HTMLFormElement;
  const apiKeyInput = document.getElementById('apiKey') as HTMLInputElement;
  const testButton = document.getElementById('testApiKey') as HTMLButtonElement;
  const statusElement = document.getElementById('status') as HTMLElement;

  // Load saved settings
  async function loadSettings() {
    try {
      const result = await chrome.storage.sync.get(['openaiApiKey']);
      if (result.openaiApiKey) {
        apiKeyInput.value = result.openaiApiKey;
      }
    } catch (error) {
      console.error('Error loading settings:', error);
    }
  }

  // Save settings
  async function saveSettings(apiKey: string) {
    try {
      await chrome.storage.sync.set({ openaiApiKey: apiKey });
      showStatus('Settings saved successfully!', 'success');
    } catch (error) {
      console.error('Error saving settings:', error);
      showStatus('Error saving settings. Please try again.', 'error');
    }
  }

  // Test API key
  async function testApiKey(apiKey: string) {
    try {
      const response = await fetch('https://api.openai.com/v1/models', {
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
      });

      if (response.ok) {
        showStatus('API key is valid!', 'success');
      } else {
        showStatus(
          'Invalid API key. Please check your key and try again.',
          'error'
        );
      }
    } catch (error) {
      console.error('Error testing API key:', error);
      showStatus(
        'Error testing API key. Please check your internet connection.',
        'error'
      );
    }
  }

  // Show status message
  function showStatus(message: string, type: 'success' | 'error') {
    statusElement.textContent = message;
    statusElement.className = `status ${type}`;
    statusElement.style.display = 'block';

    // Hide after 5 seconds
    setTimeout(() => {
      statusElement.style.display = 'none';
    }, 5000);
  }

  // Handle form submission
  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const apiKey = apiKeyInput.value.trim();

    if (!apiKey) {
      showStatus('Please enter your OpenAI API key.', 'error');
      return;
    }

    if (!apiKey.startsWith('sk-')) {
      showStatus(
        'API key should start with "sk-". Please check your key.',
        'error'
      );
      return;
    }

    await saveSettings(apiKey);
  });

  // Handle test button click
  testButton.addEventListener('click', async () => {
    const apiKey = apiKeyInput.value.trim();

    if (!apiKey) {
      showStatus('Please enter your OpenAI API key first.', 'error');
      return;
    }

    testButton.textContent = 'Testing...';
    testButton.disabled = true;

    await testApiKey(apiKey);

    testButton.textContent = 'Test API Key';
    testButton.disabled = false;
  });

  // Load settings on page load
  loadSettings();
});
