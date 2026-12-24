// "Dear Akshay" letter in the Contact section. The site has no server, so sending
// hands the finished letter to the visitor's own email (Gmail on a computer, the
// mail app on a phone) or to WhatsApp, already written. They press Send there.

const touchDevice = matchMedia('(hover: none) and (pointer: coarse)');

export function setupLetterForm(form) {
  if (!form) return;
  const status = form.querySelector('.s-letter__status');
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

  form.addEventListener('submit', event => {
    event.preventDefault();
    const { url, place } = destination(event.submitter?.value);
    if (url.startsWith('mailto:')) location.href = url;
    else window.open(url, '_blank', 'noopener');
    // The letter stays on the page, and the link covers a blocked pop-up.
    const retry = document.createElement('a');
    retry.href = url;
    retry.target = '_blank';
    retry.rel = 'noopener noreferrer';
    retry.textContent = 'Open it again';
    status.replaceChildren(`Your letter is ready in ${place}. Press Send there to post it. `, retry);
  });
}
