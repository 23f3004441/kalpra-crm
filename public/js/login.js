const quotes = [
  '"Great things in business are never done by one person; they\'re done by a team."',
  '"Every conversation is a new opportunity waiting to bloom."',
  '"Small daily progress leads to stunning quarterly results."',
  '"Consistency and warmth turn prospects into lifelong partners."'
];

(function initHeader() {
  const hour = new Date().getHours();
  let greeting = 'Good Morning! ✨';
  if (hour >= 12 && hour < 17) greeting = 'Good Afternoon! 🌸';
  else if (hour >= 17) greeting = 'Good Evening! ✨';

  document.getElementById('greetingText').textContent = greeting;
  const randomQuote = quotes[Math.floor(Math.random() * quotes.length)];
  document.getElementById('quoteText').textContent = randomQuote;
})();

const rolePills = document.querySelectorAll('.role-pill');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');

rolePills.forEach((pill) => {
  pill.addEventListener('click', () => {
    rolePills.forEach((p) => p.classList.remove('active'));
    pill.classList.add('active');
    emailInput.value = pill.dataset.email;
    passwordInput.value = 'Kalpra@123';
  });
});

document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const errorBox = document.getElementById('errorBox');
  const loginBtn = document.getElementById('loginBtn');
  errorBox.style.display = 'none';
  loginBtn.textContent = 'Signing in...';
  loginBtn.disabled = true;

  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: emailInput.value.trim(),
        password: passwordInput.value,
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      errorBox.textContent = data.message || 'Login failed.';
      errorBox.style.display = 'block';
      loginBtn.textContent = 'Sign In to Workspace';
      loginBtn.disabled = false;
      return;
    }

    localStorage.setItem('kalpra_token', data.token);
    localStorage.setItem('kalpra_user', JSON.stringify(data.user));
    window.location.href = '/dashboard.html';
  } catch (err) {
    errorBox.textContent = 'Unable to connect to server.';
    errorBox.style.display = 'block';
    loginBtn.textContent = 'Sign In to Workspace';
    loginBtn.disabled = false;
  }
});