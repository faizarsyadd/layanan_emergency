const toggleBtn=document.getElementById('darkModeToggle');
const body=document.body;
const currentTheme=localStorage.getItem('theme');
if(currentTheme==='dark') body.classList.add('dark');
toggleBtn.addEventListener('click',()=>{
    body.classList.toggle('dark');
    localStorage.setItem('theme',body.classList.contains('dark')?'dark':'light');
});

// Map
let map,userMarker,serviceMarkers=[];
const servicesContainer=document.getElementById('services');
const locationError=document.getElementById('location-error');
let userCoords=null;

// Distance
function calculateDistance(lat1,lon1,lat2,lon2){
    const R=6371;
    const dLat=(lat2-lat1)*Math.PI/180;
    const dLon=(lon2-lon1)*Math.PI/180;
    const a=Math.sin(dLat/2)**2+Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLon/2)**2;
    const c=2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
    return R*c;
}

// Fallback resmi
const fallbackData={
    police:[{name:'Polsek Terdekat',lat:null,lon:null,number:'110'}],
    hospital:[{name:'RS Terdekat',lat:null,lon:null,number:'119'}],
    fire_station:[{name:'Damkar Terdekat',lat:null,lon:null,number:'113'}],
    fuel:[{name:'SPBU Terdekat',lat:null,lon:null}]
};

// Init Map
function initMap(lat,lon){
    map=L.map('map').setView([lat,lon],14);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{
        maxZoom:19,attribution:'&copy; OpenStreetMap contributors'
    }).addTo(map);
    userMarker=L.marker([lat,lon]).addTo(map).bindPopup('Lokasi Anda').openPopup();
}

// Fetch Nearby OSM
function fetchServices(type){
    if(!userCoords) return;
    servicesContainer.innerHTML='<div class="card skeleton"></div><div class="card skeleton"></div><div class="card skeleton"></div>';
    serviceMarkers.forEach(m=>map.removeLayer(m));
    serviceMarkers=[];

    const query=`[out:json];
    node["amenity"="${type}"](around:5000,${userCoords.lat},${userCoords.lon});
    out center;`;

    fetch(`https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`)
    .then(res=>res.json())
    .then(data=>{
        servicesContainer.innerHTML='';
        if(!data.elements || data.elements.length===0){
            // pakai fallback
            fallbackData[type].forEach(item=>{
                const card=document.createElement('div');
                card.className='card';
                card.innerHTML=`<h3>${item.name}</h3>
                    <p>${type.charAt(0).toUpperCase()+type.slice(1)}</p>
                    ${item.number?`<p>Nomor: ${item.number}</p>`:''}
                    <p>Koordinat tidak tersedia</p>`;
                servicesContainer.appendChild(card);
            });
            return;
        }
        data.elements.forEach(el=>{
            const distance=calculateDistance(userCoords.lat,userCoords.lon,el.lat,el.lon);
            const card=document.createElement('div');
            card.className='card';
            card.innerHTML=`<h3>${el.tags.name||'Tidak bernama'}</h3>
                <p>${el.tags.amenity.charAt(0).toUpperCase()+el.tags.amenity.slice(1)}</p>
                <p>${distance<1?(distance*1000).toFixed(0)+' m':distance.toFixed(2)+' km'}</p>
                <a href="https://www.google.com/maps/search/?api=1&query=${el.lat},${el.lon}" target="_blank">Lihat di Google Maps</a>`;
            servicesContainer.appendChild(card);

            const marker=L.marker([el.lat,el.lon]).addTo(map)
                .bindPopup(`${el.tags.name||'Tidak bernama'}<br><a href="https://www.google.com/maps/search/?api=1&query=${el.lat},${el.lon}" target="_blank">Google Maps</a>`);
            serviceMarkers.push(marker);
        });
        if(data.elements[0]) map.setView([data.elements[0].lat,data.elements[0].lon],14);
    })
    .catch(err=>{
        console.error(err);
        // fallback
        servicesContainer.innerHTML='';
        fallbackData[type].forEach(item=>{
            const card=document.createElement('div');
            card.className='card';
            card.innerHTML=`<h3>${item.name}</h3>
                <p>${type.charAt(0).toUpperCase()+type.slice(1)}</p>
                ${item.number?`<p>Nomor: ${item.number}</p>`:''}
                <p>Koordinat tidak tersedia</p>`;
            servicesContainer.appendChild(card);
        });
    });
}

// Button
document.querySelectorAll('.action-btn').forEach(btn=>{
    btn.addEventListener('click',()=>fetchServices(btn.dataset.type));
});

// Geolocation
if(navigator.geolocation){
    navigator.geolocation.getCurrentPosition(pos=>{
        userCoords={lat:pos.coords.latitude,lon:pos.coords.longitude};
        initMap(userCoords.lat,userCoords.lon);
    },err=>{
        locationError.textContent='Lokasi tidak diizinkan. Aktifkan GPS dan muat ulang.';
        servicesContainer.innerHTML='';
    });
}else{
    locationError.textContent='Geolocation tidak didukung di browser Anda.';
    servicesContainer.innerHTML='';
}
