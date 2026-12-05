const themeStorageKey = 'aurevia-theme';
const themeColorMeta = document.querySelector('meta[name="theme-color"]');
let initialTheme = 'light';

try {
	initialTheme = localStorage.getItem(themeStorageKey) === 'dark' ? 'dark' : 'light';
} catch (error) {
	console.warn('Unable to read the saved theme preference.', error);
}

function applyTheme(theme) {
	const isDark = theme === 'dark';
	document.documentElement.dataset.theme = theme;
	if (themeColorMeta) themeColorMeta.setAttribute('content', isDark ? '#101814' : '#173b31');
	document.querySelectorAll('[data-theme-toggle]').forEach((button) => {
		button.setAttribute('aria-label', `Switch to ${isDark ? 'light' : 'dark'} mode`);
		button.querySelector('.theme-toggle-icon').textContent = isDark ? '☀' : '☾';
		button.querySelector('.theme-toggle-label').textContent = isDark ? 'Light mode' : 'Dark mode';
	});
}

applyTheme(initialTheme);

document.addEventListener('DOMContentLoaded', () => {
	applyTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
	document.querySelectorAll('[data-theme-toggle]').forEach((button) => {
		button.addEventListener('click', () => {
			const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
			applyTheme(theme);
			try {
				localStorage.setItem(themeStorageKey, theme);
			} catch (error) {
				console.warn('Unable to save the theme preference.', error);
			}
		});
	});
}, { once: true });
