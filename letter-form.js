// "Dear Akshay" letter in the Contact section. The site has no server, so sending
// hands the finished letter to the visitor's own email (Gmail on a computer, the
// mail app on a phone) or to WhatsApp, already written. They press Send there.
// First the letter is sealed in its envelope (letter-seal.js).

import { sealLetter } from './letter-seal.js';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const touchDevice = matchMedia('(hover: none) and (pointer: coarse)');

export function setupLetterForm(form) {
  if (!form) return;
  const host = form.parentElement;
  const sealed = document.getElementById('letterSealed');
  const envelopeFrom = document.querySelector('.s-envelope__from');
  const signature = form.querySelector('.s-letter__signature');
  const { name, email, message } = form.elements;

  // The signature and the envelope follow the name as it is typed.
  const mirrorName = () => {
    const value = name.value.trim();
    signature.textContent = value || 'your name';
    signature.classList.toggle('is-empty', !value);
    envelopeFrom.textContent = value || 'you';
  };
  name.addEventListener('input', mirrorName);
  mirrorName(); // browsers can restore typed values after a reload

  // The ruled area grows with the letter.
  const grow = () => {
    message.style.height = 'auto';
    message.style.height = `${message.scrollHeight}px`;
  };
  message.addEventListener('input', grow);
  if (message.value) grow();

  // Spaces alone would pass the browser's "required" check.
  const required = [[name, 'Please add your name.'], [message, 'Please write a line or two.']];
  const checkBlank = ([field, text]) => field.setCustomValidity(field.value && !field.value.trim() ? text : '');
  required.forEach(entry => entry[0].addEventListener('input', () => checkBlank(entry)));

  function compose() {
    const topic = form.elements.topic.value;
    const sender = name.value.trim();
    const greeting = form.querySelector('.s-letter__greeting').textContent.trim();
    return {
      subject: topic ? `${topic}: a letter from ${sender}` : `A letter from ${sender}`,
      body: [
        greeting,
        `My name is ${sender}${topic ? ` and I’d like to talk about: ${topic}` : ''}.`,
        message.value.trim(),
        `Write back to me at ${email.value.trim()}`,
        `Yours,\n${sender}`,
      ].join('\n\n'),
    };
  }

  function destination(channel) {
    const { subject, body } = compose();
    if (channel === 'whatsapp') {
      return { url: `https://wa.me/${form.dataset.phone.replace(/\D/g, '')}?text=${encodeURIComponent(body)}`, place: 'WhatsApp' };
    }
    const to = encodeURIComponent(form.dataset.email);
    if (touchDevice.matches) {
      return { url: `mailto:${form.dataset.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\n/g, '\r\n'))}`, place: 'your mail app' };
    }
    return { url: `https://mail.google.com/mail/?view=cm&fs=1&to=${to}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`, place: 'Gmail' };
  }

  function openMessage(url) {
    if (url.startsWith('mailto:')) location.href = url;
    // Browsers only allow a new tab for a few seconds after a click; past that, skip the
    // "pop-up blocked" warning and leave it to the button.
    else if (navigator.userActivation?.isActive !== false) window.open(url, '_blank', 'noopener');
  }

  function showSealed(url, place) {
    host.classList.add('is-sealed');
    sealed.querySelectorAll('.s-sealed__place').forEach(el => { el.textContent = place; });
    const link = sealed.querySelector('a');
    link.href = url;
    link.target = url.startsWith('mailto:') ? '_self' : '_blank';
    sealed.hidden = false;
    sealed.focus({ preventScroll: true });
    sealed.scrollIntoView({ block: 'nearest', behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (form.inert) return; // already being sealed
    const { url, place } = destination(event.submitter?.value);
    form.inert = true;
    if (!reducedMotion.matches) {
      // The scene is decoration: if it fails, the letter still goes out.
      await sealLetter(host, form, host.querySelector('.s-envelope')).catch(error => console.error('Letter animation stopped:', error));
    }
    showSealed(url, place);
    openMessage(url);
  });

  // The letter keeps its text, so it can be corrected and sealed again.
  sealed.querySelector('.s-sealed__back').addEventListener('click', () => {
    sealed.hidden = true;
    host.classList.remove('is-sealed');
    form.inert = false;
    message.focus({ preventScroll: true });
    form.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  });
}
