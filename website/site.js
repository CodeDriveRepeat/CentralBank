const copyButton = document.querySelector('#copy-command');
copyButton.addEventListener('click', async () => {
  const status = document.querySelector('#copy-status');
  try {
    await navigator.clipboard.writeText(document.querySelector('#commands').textContent);
    copyButton.textContent = 'Copied';
    status.textContent = 'Commands copied to clipboard.';
  } catch {
    copyButton.textContent = 'Select commands to copy';
    status.textContent = 'Clipboard unavailable. Select and copy the commands above.';
  }
});
