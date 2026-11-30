// Get an HTML element using its id.
function get(id) {
    return document.getElementById(id);
}

// LocalStorage saves data in the browser, even after refreshing.
var reports = JSON.parse(localStorage.getItem('cfBeginnerReports') || '[]');
var savedItems = JSON.parse(localStorage.getItem('cfBeginnerSaved') || '[]');
var users = JSON.parse(localStorage.getItem('cfBeginnerUsers') || '[]');
var currentUser = null;
var mode = 'student';
var selectedType = 'Lost';
var editId = null;
var gps = '';
var selectedPhoto = '';
var photoLoading = false;
var photoRequest = 0;
var locationRequest = 0;

// Demo admin credentials. Do not use these for real security.
var adminEmail = 'thakurayush260607@gmail.com';
var adminPassword = '2007@AT@';

function changeMode(value) {
    mode = value;
    get('studentTab').className = value === 'student' ? 'active' : '';
    get('signupTab').className = value === 'signup' ? 'active' : '';
    get('adminTab').className = value === 'admin' ? 'active' : '';
    get('loginMessage').textContent = '';
    get('nameBox').hidden = value !== 'signup';
    get('fullName').required = value === 'signup';
    get('loginTitle').textContent = 'Student Login';
    get('loginButton').textContent = 'Login';
    if (value === 'signup') {
        get('loginTitle').textContent = 'Create Student Account';
        get('loginButton').textContent = 'Sign Up';
    } else if (value === 'admin') {
        get('loginTitle').textContent = 'Admin Login';
    }
}

// Sign up or check login details.
get('loginForm').onsubmit = function(event) {
    event.preventDefault();
    var email = get('email').value.trim().toLowerCase();
    var password = get('password').value;
    if (mode === 'admin') {
        if (email === adminEmail && password === adminPassword) {
            currentUser = {name: 'Administrator', email: email, role: 'admin'};
            openWebsite();
        } else {
            get('loginMessage').textContent = 'Incorrect admin email or password.';
        }
    } else if (mode === 'signup') {
        var name = get('fullName').value.trim();
        if (!name || password.length < 4) {
            get('loginMessage').textContent = 'Enter your name and a password of at least 4 characters.';
            return;
        }
        if (email === adminEmail) {
            get('loginMessage').textContent = 'This email is reserved for admin.';
            return;
        }
        for (var i = 0; i < users.length; i++) {
            if (users[i].email === email) {
                get('loginMessage').textContent = 'Email already registered.';
                return;
            }
        }
        // Demo accounts only: passwords are stored locally as plain text.
        users.push({name: name, email: email, password: password, role: 'student'});
        try {
            localStorage.setItem('cfBeginnerUsers', JSON.stringify(users));
        } catch (error) {
            users.pop();
            get('loginMessage').textContent = 'Browser storage is unavailable or full.';
            return;
        }
        currentUser = users[users.length - 1];
        openWebsite();
    } else {
        for (var j = 0; j < users.length; j++) {
            if (users[j].email === email && users[j].password === password) {
                currentUser = users[j];
                openWebsite();
                return;
            }
        }
        get('loginMessage').textContent = 'Incorrect email or password. Sign up first.';
    }
};

function openWebsite() {
    get('loginBox').hidden = true;
    get('website').hidden = false;
    get('adminButton').hidden = currentUser.role !== 'admin';
    get('welcome').textContent = 'Signed in as ' + currentUser.name;
    get('loginForm').reset();
    // Save the signed-in email, not another copy of the password.
    try { localStorage.setItem('cfBeginnerLogin', currentUser.email); } catch (error) { }
    showPage('home');
    updateSavedCount();
}
function logout() {
    stopLiveLocation();
    locationRequest++;
    currentUser = null;
    localStorage.removeItem('cfBeginnerLogin');
    get('website').hidden = true;
    get('loginBox').hidden = false;
    changeMode('student');
}

// Hide all pages, then show the selected page.
function showPage(id) {
    if (!currentUser) return;
    if (id === 'adminPage' && currentUser.role !== 'admin') return;
    if (id !== 'mapPage') stopLiveLocation();
    var pages = document.getElementsByClassName('page');
    for (var i = 0; i < pages.length; i++) {
        pages[i].hidden = true;
    }
    get(id).hidden = false;
    updateCounts();
    if (id === 'home') showRecent();
}

function updateCounts() {
    var lost = 0;
    var found = 0;
    var recovered = 0;
    for (var i = 0; i < reports.length; i++) {
        if (reports[i].status === 'Recovered') recovered++;
        else if (reports[i].type === 'Lost') lost++;
        else found++;
    }
    get('lostCount').textContent = lost;
    get('foundCount').textContent = found;
    get('recoveredCount').textContent = recovered;
}

function newReport() {
    editId = null;
    get('reportForm').reset();
    removePhoto();
    clearLocation();
    get('person').value = currentUser.name;
    get('reportTitle').textContent = 'Report an Item';
    showPage('reportPage');
}

// Browser GPS requires permission and may need Live Server or HTTPS.
function getLocation() {
    if (!navigator.geolocation) {
        get('gpsMessage').textContent = 'GPS is not supported. Enter location manually.';
        return;
    }
    var request = ++locationRequest;
    get('gpsMessage').textContent = 'Getting your location...';
    navigator.geolocation.getCurrentPosition(function(position) {
        if (request !== locationRequest) return;
        gps = position.coords.latitude + ',' + position.coords.longitude;
        get('gpsMessage').textContent = 'GPS saved: ' + gps;
    }, function() {
        if (request !== locationRequest) return;
        get('gpsMessage').textContent = 'GPS unavailable. Enter campus location manually.';
    }, {timeout: 10000});
}
function clearLocation() {
    locationRequest++;
    gps = '';
    get('gpsMessage').textContent = '';
}

function saveReports() {
    try {
        localStorage.setItem('cfBeginnerReports', JSON.stringify(reports));
        return true;
    } catch (error) {
        alert('Browser storage is full or unavailable. Try a smaller photo.');
        reports = JSON.parse(localStorage.getItem('cfBeginnerReports') || '[]');
        return false;
    }
}

// Read a photo and resize it so it takes less browser storage.
function previewPhoto() {
    var file = get('photo').files[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024 || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
        get('photo').value = '';
        get('photoMessage').textContent = 'Choose a JPG, PNG or WebP photo under 10 MB.';
        return;
    }
    var request = ++photoRequest;
    photoLoading = true;
    get('photoMessage').textContent = 'Preparing photo...';
    var reader = new FileReader();
    reader.onload = function() {
        var image = new Image();
        image.onload = function() {
            if (request !== photoRequest) return;
            var scale = Math.min(1, 800 / Math.max(image.width, image.height));
            var canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(image.width * scale));
            canvas.height = Math.max(1, Math.round(image.height * scale));
            var context = canvas.getContext('2d');
            context.fillStyle = 'white';
            context.fillRect(0, 0, canvas.width, canvas.height);
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            selectedPhoto = canvas.toDataURL('image/jpeg', 0.75);
            photoLoading = false;
            showPhotoPreview();
        };
        image.onerror = photoError;
        image.src = reader.result;
    };
    function photoError() {
        if (request !== photoRequest) return;
        photoLoading = false;
        get('photo').value = '';
        get('photoMessage').textContent = 'Cannot read this photo. Try another image.';
    }
    reader.onerror = photoError;
    reader.readAsDataURL(file);
}
function showPhotoPreview() {
    var preview = get('photoPreview');
    preview.hidden = !selectedPhoto;
    if (selectedPhoto) preview.src = selectedPhoto;
    else preview.removeAttribute('src');
    get('photoMessage').textContent = selectedPhoto ? 'Photo ready to save.' : 'Adding a photo is optional.';
}
function removePhoto() {
    photoRequest++;
    photoLoading = false;
    selectedPhoto = '';
    get('photo').value = '';
    showPhotoPreview();
}

// Read the form and create a report object.
get('reportForm').onsubmit = function(event) {
    event.preventDefault();
    var old = null;
    for (var i = 0; i < reports.length; i++) {
        if (reports[i].id === editId) old = reports[i];
    }
    var report = {
        id: old ? old.id : Date.now().toString() + Math.random().toString().slice(2),
        type: get('type').value,
        name: get('itemName').value.trim(),
        category: get('category').value,
        person: get('person').value.trim(),
        location: get('location').value.trim(),
        date: get('date').value,
        contact: get('contact').value,
        description: get('description').value.trim(),
        gps: gps,
        photo: selectedPhoto,
        status: old ? old.status : 'Active',
        owner: old ? old.owner : currentUser.email
    };
    if (!report.name || !report.person || !report.location || !report.description) {
        alert('Please fill in all fields.');
        return;
    }
    if (photoLoading) {
        alert('Please wait until the photo preview is ready.');
        return;
    }
    addReport(report);
};
function addReport(report) {
    if (!currentUser || !canEdit(report)) return;
    var found = false;
    for (var i = 0; i < reports.length; i++) {
        if (reports[i].id === report.id) {
            reports[i] = report;
            found = true;
            break;
        }
    }
    if (!found) reports.push(report);
    if (saveReports()) {
        alert('Report saved successfully!');
        showPage('home');
    }
}

function browse(type) {
    selectedType = type;
    get('browseTitle').textContent = type + ' Items';
    get('search').value = '';
    get('filter').value = '';
    get('sortItems').value = 'newest';
    showPage('browsePage');
    displayItems();
}
function displayItems() {
    var list = get('items');
    list.textContent = '';
    var search = get('search').value.toLowerCase();
    var category = get('filter').value;
    var matches = [];
    for (var i = 0; i < reports.length; i++) {
        var item = reports[i];
        var matchesType = selectedType === 'Recovered'
            ? item.status === 'Recovered'
            : item.type === selectedType && item.status === 'Active';
        var searchable = [item.name, item.location, item.category, item.description, item.person].join(' ').toLowerCase();
        if (matchesType && searchable.includes(search) && (category === '' || item.category === category)) matches.push(item);
    }
    var sort = get('sortItems').value;
    matches.sort(function(a, b) {
        if (sort === 'name') return a.name.localeCompare(b.name);
        var diff = new Date(a.date || 0) - new Date(b.date || 0);
        return sort === 'oldest' ? diff : -diff;
    });
    for (var j = 0; j < matches.length; j++) makeCard(list, matches[j]);
    if (!list.children.length) list.textContent = 'No matching reports. Try changing your search or category.';
}

// Create text safely without inserting user input as HTML.
function addText(parent, tag, text) {
    var element = document.createElement(tag);
    element.textContent = text;
    parent.appendChild(element);
    return element;
}
function addButton(parent, text, action) {
    var button = addText(parent, 'button', text);
    button.onclick = action;
}
function canEdit(item) {
    return currentUser && (currentUser.role === 'admin' || item.owner === currentUser.email);
}
function makeCard(list, item) {
    var card = document.createElement('div');
    card.className = 'card ' + (item.status === 'Recovered' ? 'recovered' : item.type.toLowerCase());
    if (item.photo) {
        var image = document.createElement('img');
        image.src = item.photo;
        image.alt = item.name;
        card.appendChild(image);
    }
    addText(card, 'p', item.status === 'Recovered' ? 'Recovered' : item.type).className = 'badge';
    addText(card, 'h3', item.name);
    addText(card, 'p', 'Category: ' + item.category);
    addText(card, 'p', 'Location: ' + item.location);
    addText(card, 'p', 'Date: ' + item.date);
    addText(card, 'p', 'Reported by: ' + item.person);
    addText(card, 'p', item.description);
    if (item.owner && item.owner !== currentUser.email) {
        var contactLink = addText(card, 'a', 'Contact reporter by email');
        contactLink.href = 'mailto:' + encodeURIComponent(item.owner) + '?subject=' + encodeURIComponent('CampusFind: ' + item.name);
    }
    var saved = savedItems.indexOf(item.id) !== -1;
    addButton(card, saved ? '★ Saved' : '☆ Save item', function() { toggleSaved(item.id); });
    var link = addText(card, 'a', 'View on Google Maps');
    link.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(item.gps || (item.location + ', Lovely Professional University'));
    link.target = '_blank';
    link.rel = 'noopener';
    if (canEdit(item)) {
        var actions = document.createElement('div');
        addButton(actions, 'Edit', function() { editReport(item); });
        addButton(actions, item.status === 'Recovered' ? 'Reopen' : 'Mark Recovered', function() {
            if (!canEdit(item)) return;
            if (item.status === 'Recovered') item.status = 'Active';
            else item.status = 'Recovered';
            saveReports();
            refreshLists();
        });
        addButton(actions, 'Delete', function() { deleteReport(item); });
        card.appendChild(actions);
    }
    list.appendChild(card);
}
function editReport(item) {
    if (!canEdit(item)) return;
    newReport();
    editId = item.id;
    get('reportTitle').textContent = 'Edit Report';
    get('type').value = item.type;
    get('itemName').value = item.name;
    get('category').value = item.category;
    get('person').value = item.person;
    get('location').value = item.location;
    get('date').value = item.date;
    get('contact').value = item.contact;
    get('description').value = item.description;
    selectedPhoto = item.photo || '';
    showPhotoPreview();
    gps = item.gps;
    if (gps) get('gpsMessage').textContent = 'GPS saved: ' + gps;
}
function deleteReport(item) {
    if (!canEdit(item) || !confirm('Delete this report?')) return;
    for (var i = 0; i < reports.length; i++) {
        if (reports[i].id === item.id) {
            reports.splice(i, 1);
            break;
        }
    }
    saveReports();
    refreshLists();
}
function refreshLists() {
    updateCounts();
    updateSavedCount();
    if (!get('home').hidden) showRecent();
    if (!get('browsePage').hidden) displayItems();
    if (!get('adminPage').hidden) showAdmin();
    if (!get('mapPage').hidden) drawReportPins();
    if (!get('myReportsPage').hidden) renderMyReports();
    if (!get('savedPage').hidden) renderSavedItems();
    updateSavedCount();
}
// Interactive map using Leaflet and free OpenStreetMap tiles.
var campusMap = null;
var reportPins = null;
var myMarker = null;
var accuracyCircle = null;
var watchId = null;
var campus = [31.255, 75.705];
var followLocation = true;

function showMap() {
    showPage('mapPage');
    if (!currentUser) return;
    if (window.location.protocol === 'file:') {
        get('mapTileStatus').textContent = 'Open index.html using VS Code Live Server. Local files cannot send the required map referrer.';
        drawReportPins();
        return;
    }
    if (typeof L === 'undefined') {
        get('liveStatus').textContent = 'Map could not load. Check your internet connection and refresh.';
    } else {
        if (!campusMap) {
            campusMap = L.map('liveMap').setView(campus, 16);
            var tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
                maxZoom: 19,
                referrerPolicy: 'strict-origin-when-cross-origin'
            });
            tiles.on('tileerror', function() {
                get('mapTileStatus').textContent = 'Some map tiles failed. Check internet or browser privacy settings. You can still open Google Maps below.';
            });
            tiles.addTo(campusMap);
            reportPins = L.layerGroup().addTo(campusMap);
            campusMap.on('dragstart', function() { followLocation = false; });
        }
        campusMap.invalidateSize();
    }
    drawReportPins();
    if (campusMap && watchId === null) startLiveLocation();
}

// GPS automatically updates when the user moves.
function startLiveLocation() {
    if (!campusMap || !currentUser) return;
    if (!navigator.geolocation || !window.isSecureContext) {
        get('liveStatus').textContent = 'Location needs HTTPS or localhost (Live Server).';
        return;
    }
    followLocation = true;
    if (watchId !== null) {
        if (myMarker) campusMap.setView(myMarker.getLatLng(), 17);
        return;
    }
    get('liveStatus').textContent = 'Waiting for location permission / GPS...';
    get('liveTag').textContent = 'Locating…';
    watchId = navigator.geolocation.watchPosition(function(position) {
        if (watchId === null) return;
        var lat = position.coords.latitude;
        var lng = position.coords.longitude;
        var accuracy = position.coords.accuracy;
        var point = [lat, lng];
        get('externalMap').href = 'https://www.google.com/maps/search/?api=1&query=' + lat + ',' + lng;
        if (!myMarker) {
            myMarker = L.circleMarker(point, {radius: 10, color: 'white', weight: 3, fillColor: '#2563eb', fillOpacity: 1}).addTo(campusMap);
            myMarker.bindTooltip('You are here');
            accuracyCircle = L.circle(point, {radius: accuracy, color: '#2563eb', weight: 1, fillOpacity: 0.12}).addTo(campusMap);
        } else {
            myMarker.setLatLng(point);
            accuracyCircle.setLatLng(point).setRadius(accuracy);
        }
        if (followLocation) campusMap.setView(point, Math.max(campusMap.getZoom(), 17));
        get('liveTag').textContent = '● Live GPS';
        get('liveTag').classList.add('tracking');
        get('liveStatus').textContent = lat.toFixed(5) + ', ' + lng.toFixed(5) + ' · Accuracy about ' + Math.round(accuracy) + ' m · Updated ' + new Date().toLocaleTimeString();
    }, function(error) {
        stopLiveLocation();
        get('liveStatus').textContent = error.code === 1 ? 'Location permission denied. Allow access in browser settings and try again.' : 'Location unavailable. Check GPS and try again.';
    }, {enableHighAccuracy: true, timeout: 15000, maximumAge: 3000});
}

function stopLiveLocation() {
    if (watchId !== null) navigator.geolocation.clearWatch(watchId);
    watchId = null;
    if (myMarker) { campusMap.removeLayer(myMarker); myMarker = null; }
    if (accuracyCircle) { campusMap.removeLayer(accuracyCircle); accuracyCircle = null; }
    get('liveTag').textContent = 'GPS off';
    get('liveTag').classList.remove('tracking');
    get('liveStatus').textContent = 'Tracking stopped. Select Find my location to start.';
}

function centerCampus() {
    followLocation = false;
    if (campusMap) campusMap.setView(campus, 16);
}

// Show saved lost/found reports with GPS as colored pins.
function drawReportPins() {
    if (reportPins) reportPins.clearLayers();
    var list = get('mapItems');
    list.textContent = '';
    var filter = get('mapFilter').value;
    var count = 0;
    for (var i = 0; i < reports.length; i++) {
        var item = reports[i];
        if (item.status !== 'Active' || (filter !== 'All' && item.type !== filter)) continue;
        makeCard(list, item);
        if (!item.gps) continue;
        var coords = item.gps.split(',');
        var lat = Number(coords[0]);
        var lng = Number(coords[1]);
        if (coords.length !== 2 || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) continue;
        count++;
        if (reportPins) {
            var color = item.type === 'Lost' ? '#dc2626' : '#15803d';
            var pin = L.circleMarker([lat, lng], {radius: 9, color: 'white', weight: 2, fillColor: color, fillOpacity: 1}).addTo(reportPins);
            var popup = document.createElement('div');
            addText(popup, 'strong', item.type + ': ' + item.name);
            addText(popup, 'p', item.location);
            if (item.photo) {
                var photo = document.createElement('img');
                photo.src = item.photo;
                photo.alt = item.name;
                photo.className = 'map-photo';
                popup.appendChild(photo);
            }
            pin.bindPopup(popup);
        }
    }
    get('pinCount').textContent = count + ' reports with GPS coordinates. Reports without GPS are listed below.';
    if (!list.children.length) list.textContent = 'No active reports.';
}

function updateSavedCount() {
    var count = get('savedNavCount');
    if (count) count.textContent = savedItems.length ? '(' + savedItems.length + ')' : '';
}
function toggleSaved(id) {
    var index = savedItems.indexOf(id);
    if (index >= 0) savedItems.splice(index, 1);
    else savedItems.push(id);
    try { localStorage.setItem('cfBeginnerSaved', JSON.stringify(savedItems)); }
    catch (error) { alert('Could not save this item in browser storage.'); }
    refreshLists();
}
function showMyReports() {
    showPage('myReportsPage');
    renderMyReports();
}
function renderMyReports() {
    var list = get('myReports');
    list.textContent = '';
    var mine = reports.filter(function(item) { return item.owner === currentUser.email; });
    mine.sort(function(a, b) { return new Date(b.date || 0) - new Date(a.date || 0); });
    mine.forEach(function(item) { makeCard(list, item); });
    if (!mine.length) list.textContent = 'You have not submitted any reports yet.';
}
function showSavedItems() {
    showPage('savedPage');
    renderSavedItems();
}
function renderSavedItems() {
    var list = get('savedItems');
    list.textContent = '';
    var saved = reports.filter(function(item) { return savedItems.indexOf(item.id) !== -1; });
    saved.forEach(function(item) { makeCard(list, item); });
    if (!saved.length) list.textContent = 'No saved items yet. Use “Save item” on any report to bookmark it.';
}

function showAdmin() {
    if (!currentUser || currentUser.role !== 'admin') return;
    showPage('adminPage');
    get('users').textContent = '';
    get('adminItems').textContent = '';
    for (var i = 0; i < users.length; i++) {
        addText(get('users'), 'p', users[i].name + ' | ' + users[i].email);
    }
    for (var j = 0; j < reports.length; j++) {
        makeCard(get('adminItems'), reports[j]);
    }
}

// Show up to three recent reports on the dashboard.
function showRecent() {
    var list = get('recentItems');
    list.textContent = '';
    var count = 0;
    for (var i = reports.length - 1; i >= 0 && count < 3; i--) {
        makeCard(list, reports[i]);
        count++;
    }
    if (count === 0) list.textContent = 'No reports yet. Be the first to report an item!';
}

// Restore the login after a page refresh.
changeMode('student');
var savedEmail = localStorage.getItem('cfBeginnerLogin');
if (savedEmail === adminEmail) {
    currentUser = {name: 'Administrator', email: adminEmail, role: 'admin'};
} else {
    for (var i = 0; i < users.length; i++) {
        if (users[i].email === savedEmail) currentUser = users[i];
    }
}
if (currentUser) openWebsite();
