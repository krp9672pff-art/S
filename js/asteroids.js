const container      = document.getElementById('asteroid-container');
const summaryStats   = document.getElementById('summary-stats');
const startDateInput = document.getElementById('start-date');
const endDateInput   = document.getElementById('end-date');
const modal          = document.getElementById('asteroid-modal');

let allAsteroids = [];
let showHazardousOnly = false;

function setDefaultDates() {
  const today = new Date();
  const threeDaysLater = new Date(today);
  threeDaysLater.setDate(today.getDate() + 3);
  startDateInput.value = formatDate(today);
  endDateInput.value   = formatDate(threeDaysLater);
}

function formatDate(date) {
  return date.toISOString().split('T')[0];
}

async function fetchAsteroids() {
  const start = startDateInput.value;
  const end   = endDateInput.value;

  if (!start || !end) { alert('Please select both start and end dates.'); return; }

  const diffDays = (new Date(end) - new Date(start)) / (1000 * 60 * 60 * 24);
  if (diffDays > 7 || diffDays < 0) { alert('Date range must be between 1 and 7 days.'); return; }

  showLoading();

  const url = `${NASA_BASE_URL}/neo/rest/v1/feed?start_date=${start}&end_date=${end}&api_key=${NASA_API_KEY}`;

  try {
    const response = await fetch(url);
    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error_message || `HTTP ${response.status}: ${response.statusText}`);
    }
    const data = await response.json();
    processData(data);
  } catch (error) {
    showError(error.message);
  }
}

function processData(data) {
  allAsteroids = [];
  for (const date in data.near_earth_objects) {
    data.near_earth_objects[date].forEach(asteroid => {
      const approach = asteroid.close_approach_data[0] || {};
      allAsteroids.push({
        id:           asteroid.id,
        name:         asteroid.name,
        magnitude:    asteroid.absolute_magnitude_h,
        hazardous:    asteroid.is_potentially_hazardous_asteroid,
        diameter_min: asteroid.estimated_diameter.meters.estimated_diameter_min,
        diameter_max: asteroid.estimated_diameter.meters.estimated_diameter_max,
        date:         approach.close_approach_date_full || approach.close_approach_date || '—',
        velocity_kms: parseFloat(approach.relative_velocity?.kilometers_per_second || 0),
        distance_km:  parseFloat(approach.miss_distance?.kilometers || 0),
        distance_au:  parseFloat(approach.miss_distance?.astronomical || 0),
        orbit_body:   approach.orbiting_body || '—',
        nasa_url:     asteroid.nasa_jpl_url
      });
    });
  }
  allAsteroids.sort((a, b) => a.distance_km - b.distance_km);
  updateSummary(allAsteroids, data.element_count);
  renderTable(showHazardousOnly ? allAsteroids.filter(a => a.hazardous) : allAsteroids);
}

function updateSummary(asteroids, total) {
  summaryStats.style.display = 'grid';
  const hazardous = asteroids.filter(a => a.hazardous);
  const closest   = asteroids[0];
  const fastest   = [...asteroids].sort((a, b) => b.velocity_kms - a.velocity_kms)[0];
  document.getElementById('stat-total').textContent     = total;
  document.getElementById('stat-hazardous').textContent = hazardous.length;
  document.getElementById('stat-closest').textContent   = closest ? Math.round(closest.distance_km).toLocaleString() : '—';
  document.getElementById('stat-fastest').textContent   = fastest ? fastest.velocity_kms.toFixed(2) : '—';
}

function renderTable(asteroids) {
  if (asteroids.length === 0) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">☄️</div><p>NO ASTEROIDS MATCH CURRENT FILTERS</p></div>`;
    return;
  }
  const maxVelocity = Math.max(...asteroids.map(a => a.velocity_kms));
  const rows = asteroids.map(a => {
    const barWidth = Math.round((a.velocity_kms / maxVelocity) * 80);
    const diamAvg  = ((a.diameter_min + a.diameter_max) / 2).toFixed(0);
    return `
      <tr onclick="openModal('${a.id}')">
        <td class="asteroid-name">${a.name}</td>
        <td><span class="hazard-badge ${a.hazardous ? 'hazard-yes' : 'hazard-no'}">${a.hazardous ? '⚠ YES' : '✓ NO'}</span></td>
        <td>${a.date}</td>
        <td><div class="velocity-bar-wrap"><span>${a.velocity_kms.toFixed(2)}</span><div class="velocity-bar" style="width:${barWidth}px;"></div></div></td>
        <td>${Math.round(a.distance_km).toLocaleString()} km</td>
        <td>${diamAvg} m</td>
        <td>${a.magnitude.toFixed(1)}</td>
      </tr>
    `;
  }).join('');

  container.innerHTML = `
    <div class="table-wrapper">
      <table class="asteroid-table">
        <thead>
          <tr>
            <th>DESIGNATION</th><th>HAZARDOUS</th><th>APPROACH DATE</th>
            <th>VELOCITY (km/s)</th><th>MISS DISTANCE</th><th>EST. DIAMETER</th><th>MAGNITUDE</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}

function showLoading() {
  summaryStats.style.display = 'none';
  container.innerHTML = `<div class="loading-state"><div class="loader-ring"></div><p>SCANNING NEAR-EARTH SPACE...</p></div>`;
}

function showError(message) {
  summaryStats.style.display = 'none';
  container.innerHTML = `
    <div class="error-state">
      <div class="error-icon">⚠</div>
      <h3>SCAN FAILED</h3>
      <p>${message}</p>
      <button class="btn" onclick="fetchAsteroids()" style="margin-top:1rem;">⟳ RETRY</button>
    </div>
  `;
}

function openModal(id) {
  const a = allAsteroids.find(ast => ast.id === id);
  if (!a) return;
  document.getElementById('modal-name').textContent      = a.name;
  document.getElementById('modal-id').textContent        = a.id;
  document.getElementById('modal-magnitude').textContent = a.magnitude.toFixed(1);
  document.getElementById('modal-hazardous').textContent = a.hazardous ? '⚠ POTENTIALLY HAZARDOUS' : '✓ NOT HAZARDOUS';
  document.getElementById('modal-hazardous').style.color = a.hazardous ? 'var(--accent-red)' : 'var(--accent-green)';
  document.getElementById('modal-date').textContent      = a.date;
  document.getElementById('modal-velocity').textContent  = `${a.velocity_kms.toFixed(3)} km/s`;
  document.getElementById('modal-distance').textContent  = `${Math.round(a.distance_km).toLocaleString()} km (${a.distance_au.toFixed(4)} AU)`;
  document.getElementById('modal-orbit').textContent     = a.orbit_body;
  document.getElementById('modal-diameter').textContent  = `${a.diameter_min.toFixed(0)} – ${a.diameter_max.toFixed(0)} m`;
  document.getElementById('modal-nasa-link').href        = a.nasa_url;

  const diamAvg = (a.diameter_min + a.diameter_max) / 2;
  const vizSize = Math.max(30, Math.min(140, 30 + Math.log10(diamAvg + 1) * 40));
  const viz = document.getElementById('asteroid-viz');
  viz.style.width  = vizSize + 'px';
  viz.style.height = vizSize + 'px';

  modal.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  modal.classList.remove('open');
  document.body.style.overflow = '';
}

document.getElementById('modal-close').addEventListener('click', closeModal);
document.getElementById('modal-backdrop').addEventListener('click', closeModal);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

document.getElementById('hazardous-filter-btn').addEventListener('click', function() {
  showHazardousOnly = !showHazardousOnly;
  this.classList.toggle('active', showHazardousOnly);
  if (allAsteroids.length > 0) {
    renderTable(showHazardousOnly ? allAsteroids.filter(a => a.hazardous) : allAsteroids);
  }
});

document.getElementById('asteroid-fetch-btn').addEventListener('click', fetchAsteroids);

startDateInput.addEventListener('change', () => {
  const start = new Date(startDateInput.value);
  const newEnd = new Date(start);
  newEnd.setDate(start.getDate() + 3);
  endDateInput.value = formatDate(newEnd);
});

setDefaultDates();
fetchAsteroids();