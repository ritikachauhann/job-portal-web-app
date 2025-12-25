// Show post job modal
function showPostJobModal() {
  document.getElementById('postJobModal').style.display = 'block';
}

// Close post job modal
function closePostJobModal() {
  document.getElementById('postJobModal').style.display = 'none';
  document.getElementById('postJobForm').reset();
  document.querySelectorAll('.error-text').forEach(el => el.textContent = '');
}

// Close modal when clicking outside
window.onclick = function(event) {
  const postJobModal = document.getElementById('postJobModal');
  if (event.target == postJobModal) {
    closePostJobModal();
  }
}

// Prevent form resubmission on refresh
if (window.history.replaceState) {
  window.history.replaceState(null, null, window.location.href);
}