import { getSupabase } from './js/supabase.js';
import { getImages, searchProperties } from './js/properties.js';
import { formatNaira } from './js/ui.js';

const menuToggle = document.querySelector('.menu-toggle');
const primaryNav = document.querySelector('#primary-nav');
const searchForm = document.querySelector('#property-search');
const searchFeedback = document.querySelector('#search-feedback');
const listingContainer = document.querySelector('#listings-empty').parentElement;
const emptyState = document.querySelector('#listings-empty');
let searchSequence = 0;

function setPurpose(purpose) {
	searchForm.elements.namedItem('purpose').value = purpose;
	document.querySelectorAll('[data-search-purpose]').forEach((button) => {
		const selected = button.dataset.searchPurpose === purpose;
		button.classList.toggle('is-active', selected);
		button.setAttribute('aria-pressed', String(selected));
	});
}

function appendPropertyCard(property, image) {
	const card = document.createElement('a');
	card.className = 'property-card';
	card.href = `property.html?id=${encodeURIComponent(property.id)}`;
	const media = document.createElement('div');
	media.className = 'property-card-media';
	if (image?.url) {
		const photo = document.createElement('img');
		photo.src = image.url;
		photo.alt = image.alt_text || property.title;
		photo.loading = 'lazy';
		photo.decoding = 'async';
		photo.addEventListener('error', () => {
			photo.hidden = true;
			media.classList.add('is-fallback');
		}, { once: true });
		media.append(photo);
	}
	const badge = document.createElement('span');
	badge.className = 'property-card-badge';
	badge.textContent = property.purpose === 'sale' ? 'For sale' : property.purpose === 'rent' ? 'For rent' : 'Short-let';
	media.append(badge);
	const body = document.createElement('div');
	body.className = 'property-card-body';
	const title = document.createElement('h3');
	title.textContent = property.title;
	const location = document.createElement('p');
	location.className = 'property-card-location';
	location.textContent = [property.area, property.city, property.state].filter(Boolean).join(', ');
	const price = document.createElement('p');
	price.className = 'property-card-price';
	price.textContent = formatNaira(property.price);
	const details = document.createElement('p');
	details.className = 'property-card-details';
	details.textContent = [property.bedrooms ? `${property.bedrooms} beds` : '', property.bathrooms ? `${property.bathrooms} baths` : '', property.size_sqm ? `${property.size_sqm} m²` : ''].filter(Boolean).join('  ·  ');
	body.append(title, location, price, details);
	card.append(media, body);
	return card;
}

async function loadProperties(filters = {}) {
	const sequence = ++searchSequence;
	searchFeedback.textContent = 'Finding approved listings…';
	const submitButton = searchForm.querySelector('[type="submit"]');
	if (submitButton) {
		submitButton.disabled = true;
		submitButton.setAttribute('aria-busy', 'true');
	}
	emptyState.hidden = true;
	let grid = document.querySelector('.property-grid');
	if (!grid) {
		grid = document.createElement('div');
		grid.className = 'property-grid';
		grid.setAttribute('aria-live', 'polite');
		listingContainer.insertBefore(grid, emptyState);
	}
	grid.replaceChildren();
	grid.classList.add('is-loading');
	for (let index = 0; index < 3; index += 1) {
		const skeleton = document.createElement('div');
		const media = document.createElement('div');
		const body = document.createElement('div');
		const title = document.createElement('div');
		const location = document.createElement('div');
		skeleton.className = 'property-card-skeleton';
		media.className = 'property-card-skeleton-media';
		body.className = 'property-card-skeleton-body';
		title.className = 'property-card-skeleton-title';
		location.className = 'property-card-skeleton-location';
		body.append(title, location);
		skeleton.append(media, body);
		grid.append(skeleton);
	}

	try {
		const properties = await searchProperties(filters);
		if (sequence !== searchSequence) return;
		if (!properties.length) {
			grid.hidden = true;
			emptyState.hidden = false;
			const hasFilters = Object.values(filters).some((value) => value !== null && value !== '' && value !== undefined);
			emptyState.querySelector('h3').textContent = hasFilters ? 'No homes match these filters.' : 'No approved homes to show yet.';
			emptyState.querySelector('p:not(.eyebrow)').textContent = hasFilters
				? 'Try a broader location, property type, purpose, or price range.'
				: 'Approved listings will appear here after the Aurevia review team verifies the property and supporting evidence.';
			searchFeedback.textContent = hasFilters ? 'No approved properties match these filters.' : 'No approved properties are available yet.';
			return;
		}
		const images = await getImages(properties.map((property) => property.id));
		if (sequence !== searchSequence) return;
		const firstImageByProperty = new Map();
		for (const image of images) {
			if (image.url && !firstImageByProperty.has(image.property_id)) firstImageByProperty.set(image.property_id, image);
		}
		grid.classList.remove('is-loading');
		grid.append(...properties.map((property) => appendPropertyCard(property, firstImageByProperty.get(property.id))));
		grid.hidden = false;
		emptyState.hidden = true;
		searchFeedback.textContent = `${properties.length} approved ${properties.length === 1 ? 'property' : 'properties'} found.`;
	} catch (error) {
		if (sequence !== searchSequence) return;
		grid.hidden = true;
		emptyState.hidden = false;
		emptyState.querySelector('h3').textContent = 'Property search is unavailable.';
		emptyState.querySelector('p:not(.eyebrow)').textContent = error.message;
		grid.classList.remove('is-loading');
		searchFeedback.textContent = 'Search could not be completed.';
	} finally {
		if (sequence === searchSequence) {
			grid.classList.remove('is-loading');
			const submitButton = searchForm.querySelector('[type="submit"]');
			if (submitButton) {
				submitButton.disabled = false;
				submitButton.removeAttribute('aria-busy');
			}
		}
	}
}

menuToggle?.addEventListener('click', () => {
	const expanded = menuToggle.getAttribute('aria-expanded') === 'true';
	menuToggle.setAttribute('aria-expanded', String(!expanded));
	menuToggle.setAttribute('aria-label', expanded ? 'Open navigation' : 'Close navigation');
	primaryNav.classList.toggle('is-open', !expanded);
	primaryNav.setAttribute('aria-hidden', String(expanded));
	document.body.classList.toggle('mobile-nav-open', !expanded);
});

primaryNav?.addEventListener('click', (event) => {
	if (event.target.closest('a')) {
		menuToggle.setAttribute('aria-expanded', 'false');
		menuToggle.setAttribute('aria-label', 'Open navigation');
		primaryNav.classList.remove('is-open');
		primaryNav.setAttribute('aria-hidden', 'true');
		document.body.classList.remove('mobile-nav-open');
	}
});

document.querySelectorAll('[data-search-purpose]').forEach((button) => {
	button.addEventListener('click', () => setPurpose(button.dataset.searchPurpose));
});
document.querySelectorAll('[data-purpose-link]').forEach((link) => {
	link.addEventListener('click', () => setPurpose(link.dataset.purposeLink));
});
document.querySelectorAll('[data-focus-field]').forEach((button) => {
	button.addEventListener('click', () => {
		const field = searchForm.elements.namedItem(button.dataset.focusField);
			document.querySelector('#search').scrollIntoView({
				block: 'center'
			});
		field.focus({ preventScroll: true });
	});
});

searchForm.addEventListener('submit', async (event) => {
	event.preventDefault();
	const values = new FormData(searchForm);
	const minPrice = Number(values.get('minPrice')) || null;
	const maxPrice = Number(values.get('maxPrice')) || null;
	if (minPrice && maxPrice && minPrice > maxPrice) {
		searchFeedback.textContent = 'Minimum price must not exceed maximum price.';
		return;
	}
	await loadProperties({
		purpose: values.get('purpose'),
		type: values.get('type'),
		location: values.get('location'),
		minPrice,
		maxPrice
	});
});

document.querySelectorAll('[data-notice]').forEach((button) => {
	button.addEventListener('click', () => window.location.assign('account.html'));
});

document.querySelector('#current-year').textContent = new Date().getFullYear();

document.querySelectorAll('img[data-fallback]').forEach((image) => {
	image.addEventListener('error', () => {
		if (image.dataset.fallback && image.src !== new URL(image.dataset.fallback, window.location.href).href) {
			image.src = image.dataset.fallback;
		}
	}, { once: true });
});

const backToTop = document.querySelector('#back-to-top');
if (backToTop) {
	const updateBackToTop = () => {
		backToTop.classList.toggle('is-visible', window.scrollY > 360);
	};
	window.addEventListener('scroll', updateBackToTop, { passive: true });
	backToTop.addEventListener('click', () => {
		window.scrollTo({ top: 0 });
	});
	updateBackToTop();
}

const topLevelReduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!topLevelReduceMotion) {
	document.documentElement.classList.add('motion-ready');
}

const configuredSupabase = await getSupabase();
if (configuredSupabase) {
	await loadProperties();
} else {
	searchFeedback.textContent = 'Marketplace setup is in progress. Search will activate when the backend is connected.';
}

if (!topLevelReduceMotion) {
	const scrollProgress = document.createElement('div');
	scrollProgress.className = 'scroll-progress';
	scrollProgress.setAttribute('aria-hidden', 'true');
	document.body.prepend(scrollProgress);

	const cursorOrb = document.createElement('div');
	cursorOrb.className = 'motion-orb';
	cursorOrb.setAttribute('aria-hidden', 'true');
	document.body.append(cursorOrb);

	const atmosphere = document.createElement('div');
	atmosphere.className = 'motion-atmosphere';
	atmosphere.setAttribute('aria-hidden', 'true');
	for (let index = 0; index < 14; index += 1) {
		const particle = document.createElement('span');
		particle.style.setProperty('--particle-x', `${(index * 37 + 11) % 100}%`);
		particle.style.setProperty('--particle-delay', `${(index % 7) * -.9}s`);
		particle.style.setProperty('--particle-duration', `${7 + (index % 5) * 1.4}s`);
		particle.style.setProperty('--particle-size', `${2 + (index % 3)}px`);
		atmosphere.append(particle);
	}
	document.body.append(atmosphere);

	const heroTitleAccent = document.querySelector('.hero h1 em');
	if (heroTitleAccent) {
		const letters = [...heroTitleAccent.textContent];
		heroTitleAccent.textContent = '';
		letters.forEach((letter, index) => {
			const character = document.createElement('span');
			character.className = 'title-character';
			character.textContent = letter === ' ' ? '\u00a0' : letter;
			character.style.setProperty('--character-delay', `${.9 + index * .055}s`);
			heroTitleAccent.append(character);
		});
	}

	const revealTargets = document.querySelectorAll(
		'.section-heading, .listings-empty, .how-intro, .step, .owners-image, .owners-copy'
	);
	revealTargets.forEach((element, index) => {
		if (!element.hasAttribute('data-reveal')) element.setAttribute('data-reveal', index % 2 ? 'right' : 'left');
	});

	const revealObserver = new IntersectionObserver((entries, observer) => {
		entries.forEach((entry) => {
			if (!entry.isIntersecting) return;
			entry.target.classList.add('is-visible');
			observer.unobserve(entry.target);
		});
	}, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });

	const observeRevealTargets = () => {
		document.querySelectorAll('[data-reveal]:not(.is-visible)').forEach((element) => {
			revealObserver.observe(element);
		});
	};
	observeRevealTargets();

	const mutationObserver = new MutationObserver(() => {
		document.querySelectorAll('.property-card:not([data-reveal])').forEach((card, index) => {
			card.setAttribute('data-reveal', 'up');
			card.setAttribute('data-reveal-delay', String(index % 3));
			revealObserver.observe(card);
			setupCardTilt(card);
		});
	});
	mutationObserver.observe(document.querySelector('#homes'), {
		childList: true,
		subtree: true
	});

	document.querySelectorAll('.property-card').forEach(setupCardTilt);

	function setupCardTilt(card) {
		card.addEventListener('pointermove', (event) => {
			if (event.pointerType === 'touch') return;
			const bounds = card.getBoundingClientRect();
			const x = (event.clientX - bounds.left) / bounds.width - .5;
			const y = (event.clientY - bounds.top) / bounds.height - .5;
			card.style.setProperty('--tilt-x', `${x * 9}deg`);
			card.style.setProperty('--tilt-y', `${y * -9}deg`);
			card.style.setProperty('--spot-x', `${(x + .5) * 100}%`);
			card.style.setProperty('--spot-y', `${(y + .5) * 100}%`);
			card.classList.add('is-tilting');
		});
		card.addEventListener('pointerleave', () => {
			card.classList.remove('is-tilting');
			card.style.removeProperty('--tilt-x');
			card.style.removeProperty('--tilt-y');
			card.style.removeProperty('--spot-x');
			card.style.removeProperty('--spot-y');
		});
	}

	document.querySelectorAll('.button, .search-button, .purpose-tabs button').forEach((control) => {
		control.addEventListener('pointermove', (event) => {
			if (event.pointerType === 'touch') return;
			const bounds = control.getBoundingClientRect();
			const x = event.clientX - (bounds.left + bounds.width / 2);
			const y = event.clientY - (bounds.top + bounds.height / 2);
			control.style.setProperty('--magnet-x', `${x * .12}px`);
			control.style.setProperty('--magnet-y', `${y * .12}px`);
		});
		control.addEventListener('pointerleave', () => {
			control.style.removeProperty('--magnet-x');
			control.style.removeProperty('--magnet-y');
		});
		control.addEventListener('pointerdown', (event) => {
			if (event.pointerType === 'touch') return;
			const bounds = control.getBoundingClientRect();
			control.style.setProperty('--ripple-x', `${event.clientX - bounds.left}px`);
			control.style.setProperty('--ripple-y', `${event.clientY - bounds.top}px`);
			control.classList.remove('is-rippling');
			void control.offsetWidth;
			control.classList.add('is-rippling');
		});
	});

	let cursorX = innerWidth / 2;
	let cursorY = innerHeight / 2;
	let renderedCursorX = cursorX;
	let renderedCursorY = cursorY;
	let scrollFrame = 0;

	window.addEventListener('pointermove', (event) => {
		cursorX = event.clientX;
		cursorY = event.clientY;
	}, { passive: true });

	const updateMotion = () => {
		renderedCursorX += (cursorX - renderedCursorX) * .12;
		renderedCursorY += (cursorY - renderedCursorY) * .12;
		cursorOrb.style.left = `${renderedCursorX}px`;
		cursorOrb.style.top = `${renderedCursorY}px`;

		const scrollable = document.documentElement.scrollHeight - window.innerHeight;
		const progress = scrollable > 0 ? Math.min(1, window.scrollY / scrollable) : 0;
		scrollProgress.style.transform = `scaleX(${progress})`;

		const heroVisual = document.querySelector('.hero-visual');
		if (heroVisual) {
			const bounds = heroVisual.getBoundingClientRect();
			if (bounds.bottom > 0 && bounds.top < window.innerHeight) {
				const offset = Math.max(-12, Math.min(12, (window.innerHeight / 2 - bounds.top) * -.018));
				heroVisual.style.setProperty('--hero-y', `${offset}px`);
			}
		}

		scrollFrame = requestAnimationFrame(updateMotion);
	};
	scrollFrame = requestAnimationFrame(updateMotion);

	window.addEventListener('pagehide', () => {
		cancelAnimationFrame(scrollFrame);
		revealObserver.disconnect();
		mutationObserver.disconnect();
	}, { once: true });
}
