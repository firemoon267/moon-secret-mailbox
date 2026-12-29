// Bookmark titles activate the same existing handlers as the artwork hotspots.
document.querySelectorAll('[data-chapter-target]').forEach(button => {
  button.addEventListener('click', () => document.getElementById(button.dataset.chapterTarget)?.click());
});
