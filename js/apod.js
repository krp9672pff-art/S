const heroBg = document.getElementById('hero-bg');
const heroContent = document.getElementById('hero-content');
const apodInfo = document.getElementById('apod-info');
const apodError = document.getElementById('apod-error');
const dateInput = document.getElementById('apod-date');
const dateVal = document.getElementById('date-val');

const today = new Date().toISOString().split('T')[0];
dateInput.max = today;
dateInput.min = '1995-06-16';
dateInput.value = today;

async function fetchAPOD(date) {
  showLoading();
  const url = `${NASA_BASE_URL}/planetary/apod?api_key=${NASA_API_KEY}&date=${date}`;
  try {
    const response = await fetch(url);
    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.msg || `HTTP ${response.status}: ${response.statusText}`);
    }
    const data = await response.json();
    renderAPOD(data);
  } catch (error) {
    showError(error.message);
  }
}

function renderAPOD(data) {
  const d = new Date(data.date + 'T00:00:00');
  dateVal.textContent = d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  if (data.media_type === 'image') {
    heroBg.style.backgroundImage = `url('${data.url}')`;
    heroBg.classList.add('loaded');
    heroContent.innerHTML = '';
  } else if (data.media_type === 'video') {
    heroBg.style.backgroundImage = '';
    heroBg.classList.remove('loaded');
    heroContent.innerHTML = `
      <div class="hero-iframe-wrapper">
        <iframe src="${data.url}" allow="autoplay; fullscreen" allowfullscreen></iframe>
      </div>
      <div class="hero-video-label">▶️ VIDEO CONTENT — SCROLL DOWN FOR DETAILS</div>
    `;
  }

  document.getElementById('apod-title').textContent = data.title;
  document.getElementById('apod-explanation').textContent = data.explanation;
  document.getElementById('apod-media-type').textContent = data.media_type.toUpperCase();
  document.getElementById('apod-copyright').textContent = data.copyright ? `©️ ${data.copyright.trim()}` : 'Public Domain / NASA';

  const hdLink = document.getElementById('apod-hdlink');
  if (data.hdurl && data.media_type === 'image') {
    hdLink.href = data.hdurl;
    hdLink.style.display = 'block';
  } else {
    hdLink.style.display = 'none';
  }

  apodInfo.style.display = 'grid';
  apodError.style.display = 'none';
}

function showLoading() {
  heroContent.innerHTML = `
    <div class="loading-state">
      <div class="loader-ring"></div>
      <p>FETCHING TRANSMISSION...</p>
    </div>
  `;
  heroBg.classList.remove('loaded');
  heroBg.style.backgroundImage = '';
  apodInfo.style.display = 'none';
  apodError.style.display = 'none';
}

function showError(message) {
  heroContent.innerHTML = '';
  apodInfo.style.display = 'none';
  apodError.style.display = 'block';
  apodError.innerHTML = `
    <div class="error-state">
      <div class="error-icon">⚠</div>
      <h3>TRANSMISSION FAILED</h3>
      <p>${message}</p>
      <button class="btn" onclick="fetchAPOD(dateInput.value)" style="margin-top:1rem;">⟳ RETRY</button>
    </div>
  `;
}

function getRandomDate() {
  const start = new Date('1995-06-16');
  const end = new Date();
  const ms = start.getTime() + Math.random() * (end.getTime() - start.getTime());
  return new Date(ms).toISOString().split('T')[0];
}

document.getElementById('apod-fetch-btn').addEventListener('click', () => {
  if (dateInput.value) fetchAPOD(dateInput.value);
});

document.getElementById('apod-random-btn').addEventListener('click', () => {
  const randomDate = getRandomDate();
  dateInput.value = randomDate;
  fetchAPOD(randomDate);
});

dateInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') fetchAPOD(dateInput.value);
});

fetchAPOD(today);
