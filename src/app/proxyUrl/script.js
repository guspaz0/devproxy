window.onload = async () => {
  // Apply dark mode if system prefers it
  if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    document.body.classList.add('dark-mode');
  }

  const urlInput = document.getElementById('urlInput');
  const saveButton = document.getElementById('save');
  const cancelButton = document.getElementById('cancel');

  // Load current URL
  try {
    const config = await window.proxyApi.getProxyConfig();
    urlInput.value = config.targetUrl;
  } catch (error) {
    console.error('Error loading config:', error);
  }

  saveButton.addEventListener('click', async () => {
    try {
      const newUrl = urlInput.value.trim();
      if (newUrl) {
        await window.proxyApi.setTargetUrl(newUrl);
        window.close();
      }
    } catch (error) {
      console.error('Error saving URL:', error);
    }
  });

  cancelButton.addEventListener('click', () => {
    window.close();
  });
};