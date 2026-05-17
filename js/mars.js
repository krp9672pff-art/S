const gallery = document.getElementById('mars-gallery');
const photoCount = document.getElementById('photo-count');
const roverSelect = document.getElementById('rover-select');
const cameraSelect = document.getElementById('camera-select');
const solInput = document.getElementById('sol-input');
const lightbox = document.getElementById('lightbox');

const camerasByRover = {
  curiosity: ['','FHAZ','RHAZ','MAST','CHEMCAM','MAHLI','MARDI','NAVCAM'],
  opportunity: ['','FHAZ','RHAZ','NAVCAM','PANCAM','MINITES'],
  spirit: ['','FHAZ','RHAZ','NAVCAM','PANCAM','MINITES']
};

const defaultSol = { curiosity: 1000, opportunity: 500, spirit: 500 };

const sampleMarsPhotos = [
  {
    id: 'sample-1',
    sol: 1000,
    camera: { name: 'FHAZ', full_name: 'Front Hazard Avoidance Camera' },
    img_src: 'https://via.placeholder.com/640x480/111111/ffffff?text=Mars+Curiosity+FHAZ',
    earth_date: '2015-05-30',
    rover: { name: 'Curiosity' }
  },
  {
    id: 'sample-2',
    sol: 1000,
    camera: { name: 'PANCAM', full_name: 'Panoramic Camera' },
    img_src: 'https://via.placeholder.com/640x480/222222/ffffff?text=Mars+Opportunity+PANCAM',
    earth_date: '2005-01-15',
    rover: { name: 'Opportunity' }
  },
  {
    id: 'sample-3',
    sol: 1000,
    camera: { name: 'NAVCAM', full_name: 'Navigation Camera' },
    img_src: 'https://via.placeholder.com/640x480/333333/ffffff?text=Mars+Spirit+NAVCAM',
    earth_date: '2004-01-15',
    rover: { name: 'Spirit' }
  }
];

async function fetchMarsImagesFallback(rover) {
  const query = encodeURIComponent(`${rover} rover mars`);
  const url = `https://images-api.nasa.gov/search?q=${query}&media_type=image`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Fallback API HTTP ${response.status}`);
  const data = await response.json();
  const items = data.collection?.items || [];
  return items.slice(0, 25).map(item => {
    const meta = item.data?.[0] || {};
    const link = item.links?.find(l => l.render === 'image') || item.links?.[0] || {};
    return {
      id: meta.nasa_id || meta.title || `fallback-${Math.random().toString(36).slice(2)}`,
      sol: '—',
      camera: {
        name: meta.title ? meta.title.slice(0, 24) : 'Mars Image',
        full_name: meta.description || meta.title || 'NASA Mars Image'
      },
      img_src: link.href || '',
      earth_date: (meta.date_created || '').slice(0, 10) || 'Unknown',
      rover: { name: rover.charAt(0).toUpperCase() + rover.slice(1) }
    };
  }).filter(photo => photo.img_src);
}

roverSelect.addEventListener('change', () => {
  const rover = roverSelect.value;
  Array.from(cameraSelect.options).forEach(opt => {
    opt.hidden = opt.value !== '' && !camerasByRover[rover].includes(opt.value);
  });
  cameraSelect.value = '';
  solInput.value = defaultSol[rover];
});

async function fetchMarsPhotos() {
  const rover = roverSelect.value;
  const camera = cameraSelect.value;
  const sol = parseInt(solInput.value, 10) || 1000;

  showGalleryLoading();

  let url = `${NASA_BASE_URL}/mars-photos/api/v1/rovers/${rover}/photos?sol=${sol}&api_key=${NASA_API_KEY}`;
  if (camera) url += `&camera=${camera}`;

  try {
    const response = await fetch(url);
    if (!response.ok) {
      if (response.status === 404) {
        const fallback = await fetchMarsImagesFallback(rover);
        if (fallback.length) {
          return renderGallery(fallback, 'NASA Mars API currently unavailable — showing related NASA images');
        }
        return renderGallery(sampleMarsPhotos, 'NASA Mars API currently unavailable');
      }
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error_message || `HTTP ${response.status}: ${response.statusText}`);
    }
    const data = await response.json();
    renderGallery(data.photos || []);
  } catch (error) {
    if (/Failed to fetch|Network|404/.test(error.message)) {
      try {
        const fallback = await fetchMarsImagesFallback(rover);
        if (fallback.length) {
          return renderGallery(fallback, 'Unable to reach NASA Mars API — showing related NASA images');
        }
      } catch (fallbackError) {
        console.warn('Fallback fetch failed', fallbackError);
      }
      return renderGallery(sampleMarsPhotos, 'Unable to reach NASA Mars API');
    }
    showGalleryError(error.message);
  }
}

function renderGallery(photos, fallbackReason = '') {
  gallery.innerHTML = '';
  photoCount.style.display = 'block';

  if (photos.length === 0) {
    photoCount.innerHTML = `Found <em>0</em> photos — try a different sol or camera.`;
    gallery.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📡</div>
        <p>NO IMAGES FOUND FOR THIS SOL / CAMERA COMBINATION</p>
      </div>
    `;
    return;
  }

  const displayed = photos.slice(0, 25);
  if (fallbackReason) {
    photoCount.innerHTML = `${fallbackReason} — showing ${displayed.length} sample photo${displayed.length !== 1 ? 's' : ''}`;
  } else {
    photoCount.innerHTML = `Found <em>${photos.length}</em> photo${photos.length !== 1 ? 's' : ''} — showing ${displayed.length}`;
  }

  displayed.forEach((photo, index) => {
    const card = document.createElement('div');
    card.className = 'photo-card';
    card.style.animationDelay = `${index * 0.04}s`;
    card.innerHTML = `
      <div class="photo-card-overlay"><span class="photo-card-overlay-icon">⊕</span></div>
      <img src="${photo.img_src}" alt="Mars photo by ${photo.rover.name}" loading="lazy" onerror="this.parentElement.style.display='none'" />
      <div class="photo-card-meta">
        <span class="photo-card-camera">${photo.camera.name}</span>
        <span class="photo-card-sol">SOL ${photo.sol}</span>
      </div>
    `;
    card.addEventListener('click', () => openLightbox(photo));
    gallery.appendChild(card);
  });
}

function showGalleryLoading() {
  photoCount.style.display = 'none';
  gallery.innerHTML = `
    <div class="loading-state">
      <div class="loader-ring"></div>
      <p>DOWNLOADING FROM MARS RELAY SATELLITE...</p>
    </div>
  `;
}

function showGalleryError(message) {
  photoCount.style.display = 'none';
  gallery.innerHTML = `
    <div class="error-state">
      <div class="error-icon">⚠</div>
      <h3>SIGNAL LOST</h3>
      <p>${message}</p>
      <button class="btn" onclick="fetchMarsPhotos()" style="margin-top:1rem;">⟳ RETRY</button>
    </div>
  `;
}

function openLightbox(photo) {
  document.getElementById('lightbox-img').src = photo.img_src;
  document.getElementById('lb-camera').textContent = photo.camera.full_name;
  document.getElementById('lb-date').textContent = photo.earth_date;
  document.getElementById('lb-sol').textContent = `SOL ${photo.sol}`;
  document.getElementById('lb-rover').textContent = photo.rover.name.toUpperCase();
  lightbox.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeLightbox() {
  lightbox.classList.remove('open');
  document.body.style.overflow = '';
  setTimeout(() => { document.getElementById('lightbox-img').src = ''; }, 300);
}

document.getElementById('lightbox-close').addEventListener('click', closeLightbox);
document.getElementById('lightbox-backdrop').addEventListener('click', closeLightbox);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeLightbox(); });

document.querySelectorAll('.rover-chip').forEach(chip => {
  chip.addEventListener('click', () => {
    roverSelect.value = chip.dataset.rover;
    roverSelect.dispatchEvent(new Event('change'));
    fetchMarsPhotos();
  });
});

document.getElementById('mars-fetch-btn').addEventListener('click', fetchMarsPhotos);
solInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') fetchMarsPhotos(); });
