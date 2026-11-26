 'use strict'; // Strenger Modus: verhindert z. B. versehentlich nicht deklarierte Variablen


  // Cookie Clicker – Spiellogik mit localStorage

   //Überblick, was das Skript macht:
  // 1. Cookie anklicken  -> Score steigt (1 + Bonus der gekauften Öfen)
  // 2. Shop              -> Öfen kaufen, die jeden Klick wertvoller machen
  // 3. Highscores        -> hinzufügen, bearbeiten (Edit), löschen (Delete)
 //  4. localStorage      -> alles wird im Browser gespeichert und beim
  // Neuladen der Seite wiederhergestellt
 



  // 1. KONFIGURATION (feste Werte, die sich nie ändern)


// Name, unter dem alles im localStorage abgelegt wird (der "Schlüssel")
const STORAGE_KEY = 'cookieKlickerState';

// Jeder gekaufte Ofen macht den nächsten 15 % teurer
const PRICE_GROWTH = 1.15;

// So viele Einträge dürfen maximal in der Highscore-Liste stehen
const MAX_HIGHSCORES = 10;

// Alle Öfen aus dem Shop. Die Reihenfolge ist wichtig: sie entspricht
// den Zeilen der Shop-Tabelle im HTML (Index 0 = erste Zeile usw.)
//   id        = eindeutiger Name (wird beim Speichern verwendet)
//   bonus     = Extra-Cookies PRO KLICK, die ein Ofen bringt
//   basePrice = Startpreis des ersten Ofens
const SHOP_ITEMS = [
    { id: 'wood-oven',   name: 'Wood-Fired Oven',        bonus: 1,    basePrice: 50 },
    { id: 'brick-oven',  name: 'Brick Oven',             bonus: 5,    basePrice: 100 },
    { id: 'turbo-oven',  name: 'Convection Turbo Oven',  bonus: 20,   basePrice: 500 },
    { id: 'rotary-oven', name: 'Industrial Rotary Oven', bonus: 100,  basePrice: 2000 },
    { id: 'tunnel-oven', name: 'Tunnel Oven',            bonus: 500,  basePrice: 10000 },
    { id: 'factory',     name: 'Cookie Factory',         bonus: 2000, basePrice: 50000 }
];



  // 2. DOM-ELEMENTE HOLEN
  // "DOM" = die Seite als Baum aus Elementen. Mit getElementById /
   //querySelector holen wir uns Elemente, um sie zu ändern.

const scoreDisplay = document.getElementById('score');          // Anzeige: Cookies
const highscoreDisplay = document.getElementById('highscore');  // Anzeige: bester Score
const clickValueDisplay = document.getElementById('per-click');  // Anzeige: Cookies pro Klick
const cookieButton = document.getElementById('cookie-button');  // der Cookie zum Klicken
const resetButton = document.getElementById('reset-button');    // Reset-Button
const highscoreForm = document.querySelector('#highscores form');   // Formular für den Namen
const nameInput = document.getElementById('name');                   // Eingabefeld für den Namen
const highscoreTable = document.querySelector('#highscores table');  // Highscore-Tabelle
const shopRows = document.querySelectorAll('#shop tbody tr');       // alle Zeilen der Shop-Tabelle



   //3. SPIELSTAND: LADEN UND SPEICHERN (localStorage)

  // localStorage speichert Text (Strings) dauerhaft im Browser.
  // Er bleibt auch nach dem Neuladen oder Schließen der Seite.
   //Objekte müssen deshalb umgewandelt werden:
    // JSON.stringify(objekt) -> Text   (zum Speichern)
    // JSON.parse(text)       -> Objekt (zum Laden)


// Startzustand eines neuen Spiels
function createDefaultState() {
    return {
        score: 0,   // aktuelle Cookies
        owned: {},  // gekaufte Öfen, z. B. { 'wood-oven': 2 }
        highscores: [
            { name: 'Anna', score: 5400 },
            { name: 'Ben', score: 3200 },
            { name: 'Mia', score: 1900 }
        ]
    };
}

// Prüft, ob ein Highscore-Eintrag gültig ist (Name = Text, Score = Zahl >= 0)
// Schützt davor, dass kaputte Daten im localStorage das Spiel zerstören.
function isValidEntry(entry) {
    return entry
        && typeof entry.name === 'string'
        && Number.isFinite(entry.score)
        && entry.score >= 0;
}

// Liest den gespeicherten Spielstand aus dem localStorage
function loadState() {
    const fallback = createDefaultState(); // Standardwerte, falls nichts Brauchbares gespeichert ist
    try {
        const raw = localStorage.getItem(STORAGE_KEY); // gespeicherter Text oder null
        if (!raw) {
            return fallback; // noch nie gespeichert -> neues Spiel
        }
        const saved = JSON.parse(raw); // Text zurück in ein Objekt umwandeln

        const state = {
            // Score nur übernehmen, wenn er eine gültige Zahl ist
            score: Number.isFinite(saved.score) && saved.score >= 0 ? Math.floor(saved.score) : 0,
            owned: {},
            // Nur gültige Highscore-Einträge behalten
            highscores: Array.isArray(saved.highscores)
                ? saved.highscores.filter(isValidEntry)
                : fallback.highscores
        };

        // Für jeden bekannten Ofen die gekaufte Anzahl übernehmen (sonst 0)
        SHOP_ITEMS.forEach(function (item) {
            const count = saved.owned ? saved.owned[item.id] : 0;
            state.owned[item.id] = Number.isInteger(count) && count > 0 ? count : 0;
        });

        return state;
    } catch (error) {
        // Falls JSON kaputt ist: Fehler loggen, mit neuem Spiel weitermachen
        console.error('Gespeicherte Daten konnten nicht gelesen werden:', error);
        return fallback;
    }
}

// Schreibt den aktuellen Spielstand in den localStorage
function saveState() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
        console.error('Speichern in localStorage fehlgeschlagen:', error);
    }
}

// Der gesamte Spielstand lebt in diesem einen Objekt "state".
// Beim Start wird er aus dem localStorage geladen.
let state = loadState();


  // 4. HILFSFUNKTIONEN (rechnen, aber noch nichts anzeigen)
  

// Wie viele Stück dieses Ofens besitze ich? (0, wenn noch keiner gekauft)
function getOwned(item) {
    return state.owned[item.id] || 0;
}

// Aktueller Preis: Startpreis * 1.15 hoch (Anzahl bereits gekaufter), aufgerundet
function getPrice(item) {
    return Math.ceil(item.basePrice * Math.pow(PRICE_GROWTH, getOwned(item)));
}

// Cookies pro Klick: 1 Grundwert + Bonus aller gekauften Öfen (Anzahl * Bonus)
// Beispiel: 1 Wood-Fired Oven gekauft -> 1 + 1*1 = 2 Cookies pro Klick
// reduce() geht alle Öfen durch und addiert die Boni auf (Startwert = 1).
function getCookiesPerClick() {
    return SHOP_ITEMS.reduce(function (sum, item) {
        return sum + getOwned(item) * item.bonus;
    }, 1);
}

// Höchster Score der Highscore-Liste (für die Anzeige im Scoreboard)
function getBestScore() {
    return state.highscores.reduce(function (best, entry) {
        return Math.max(best, entry.score);
    }, 0);
}

// Zahl mit Tausenderpunkt anzeigen: 5400 -> "5.400"
function formatNumber(number) {
    return number.toLocaleString('de-DE');
}


  // 5. ANZEIGE AKTUALISIEREN ("render")
  // Diese Funktionen schreiben die Werte aus "state" ins HTML.
  

// Scoreboard oben: Cookies, Cookies pro Klick, Highscore
function renderScoreboard() {
    scoreDisplay.textContent = formatNumber(state.score);
    highscoreDisplay.textContent = formatNumber(getBestScore());
    if (clickValueDisplay) {
        clickValueDisplay.textContent = formatNumber(getCookiesPerClick());
    }
}

// Shop-Tabelle: Preis, Anzahl im Button, Button deaktivieren wenn zu teuer
function renderShop() {
    SHOP_ITEMS.forEach(function (item, index) {
        const row = shopRows[index]; // passende Zeile im HTML
        if (!row) {
            return; // falls im HTML eine Zeile fehlt
        }
        const price = getPrice(item);
        const priceCell = row.children[1];        // 2. Spalte = Preis
        const button = row.querySelector('button');

        priceCell.textContent = formatNumber(price);
        button.textContent = 'Buy (' + getOwned(item) + ')'; // Anzahl gekaufter Öfen
        button.disabled = state.score < price;               // zu wenig Cookies -> ausgegraut
    });
}

// Highscore-Tabelle komplett neu aufbauen
function renderHighscores() {
    highscoreTable.innerHTML = ''; // alte Inhalte entfernen

    // Kopfzeile 
    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    ['Rank', 'Name', 'Cookies', 'Actions'].forEach(function (title) {
        const th = document.createElement('th');
        th.textContent = title;
        headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    highscoreTable.appendChild(thead);

    //  Einträge 
    // Wir benutzen createElement + textContent statt innerHTML.
    // So kann ein Name wie "<b>hi</b>" kein HTML einschleusen (Sicherheit, XSS).
    const tbody = document.createElement('tbody');
    state.highscores.forEach(function (entry, index) {
        const row = document.createElement('tr');

        const rankCell = document.createElement('td');
        rankCell.textContent = index + 1; // Platz 1, 2, 3 ...

        const nameCell = document.createElement('td');
        nameCell.textContent = entry.name;

        const scoreCell = document.createElement('td');
        scoreCell.textContent = formatNumber(entry.score);

        // Zelle mit den Buttons Edit und Delete
        const actionCell = document.createElement('td');

        const editButton = document.createElement('button');
        editButton.type = 'button'; // "button" = löst kein Formular-Submit aus
        editButton.textContent = 'Edit';
        editButton.addEventListener('click', function () {
            editHighscore(index); // index = welcher Eintrag
        });

        const deleteButton = document.createElement('button');
        deleteButton.type = 'button';
        deleteButton.textContent = 'Delete';
        deleteButton.addEventListener('click', function () {
            deleteHighscore(index);
        });

        actionCell.appendChild(editButton);
        actionCell.appendChild(deleteButton);

        row.appendChild(rankCell);
        row.appendChild(nameCell);
        row.appendChild(scoreCell);
        row.appendChild(actionCell);
        tbody.appendChild(row);
    });
    highscoreTable.appendChild(tbody);
}

// Alles auf einmal aktualisieren (beim Start und nach "Reset")
function render() {
    renderScoreboard();
    renderShop();
    renderHighscores();
}


  // 6. COOKIE KLICKEN
  

// Wird bei jedem Klick auf den Cookie aufgerufen.
// "event" enthält Infos zum Klick; event.currentTarget = der angeklickte Button.
function scoreCounter(event) {
    state.score += getCookiesPerClick(); // 1 Cookie + Bonus der gekauften Öfen

    // Zufällige Farbe: Zahl zwischen 0 und 0xffffff (16,7 Mio.),
    // als Hex-Text (toString(16)); padStart(6,'0') füllt auf 6 Zeichen auf
    const randomColor = Math.floor(Math.random() * 0xffffff)
        .toString(16)
        .padStart(6, '0');
    event.currentTarget.style.backgroundColor = '#' + randomColor;

    saveState();        // Spielstand sichern
    renderScoreboard(); // Anzeige aktualisieren
    renderShop();       // evtl. wird ein Ofen jetzt kaufbar
}

// Funktion mit dem Klick-Ereignis verbinden (Event Listener)
if (cookieButton) {
    cookieButton.addEventListener('click', scoreCounter);
}


  // 7. SHOP: ÖFEN KAUFEN
 
function buyItem(item) {
    const price = getPrice(item);
    if (state.score < price) {
        return; // zu wenig Cookies -> nichts tun
    }
    state.score -= price;                    // bezahlen
    state.owned[item.id] = getOwned(item) + 1; // Anzahl um 1 erhöhen

    saveState();
    renderScoreboard();
    renderShop(); // neuer (höherer) Preis wird angezeigt
}

// Jeden Buy-Button mit "seinem" Ofen verbinden
SHOP_ITEMS.forEach(function (item, index) {
    const row = shopRows[index];
    if (!row) {
        return;
    }
    row.querySelector('button').addEventListener('click', function () {
        buyItem(item);
    });
});

// Es gibt bewusst KEIN setInterval/Timer: Der Score steigt NUR durch Klicks auf den Cookie.
// Gekaufte Öfen erhöhen nur, wie viele Cookies ein Klick bringt (siehe getCookiesPerClick).


  // 8. HIGHSCORES: HINZUFÜGEN, BEARBEITEN, LÖSCHEN
   //(das ist das "CRUD" aus der Aufgabe: Daten hinzufügen,
  // ändern, löschen – und sie bleiben nach dem Neuladen erhalten)


// Liste absteigend nach Score sortieren und auf MAXHIGHSCORES kürzen
function sortHighscores() {
    state.highscores.sort(function (a, b) {
        return b.score - a.score; // größter Wert zuerst
    });
    state.highscores = state.highscores.slice(0, MAX_HIGHSCORES);
}

// HINZUFÜGEN (Create)
function addHighscore(name, score) {
    state.highscores.push({ name: name, score: score });
    sortHighscores();
    saveState();
    renderScoreboard();
    renderHighscores();
}

// BEARBEITEN (Update): Name über ein Eingabefenster ändern
function editHighscore(index) {
    const entry = state.highscores[index];
    const newName = prompt('Neuer Name für diesen Eintrag:', entry.name);

    // prompt gibt null zurück, wenn man "Abbrechen" klickt.
    // Leere Namen übernehmen wir nicht.
    if (newName === null || newName.trim() === '') {
        return;
    }
    entry.name = newName.trim().slice(0, 20); // max. 20 Zeichen

    saveState();
    renderHighscores();
}

// LÖSCHEN (Delete) mit Sicherheitsabfrage
function deleteHighscore(index) {
    const entry = state.highscores[index];
    if (!confirm('Eintrag "' + entry.name + '" wirklich löschen?')) {
        return; // Abbrechen geklickt
    }
    state.highscores.splice(index, 1); // 1 Element an Position index entfernen

    saveState();
    renderScoreboard();
    renderHighscores();
}

// Formular "Save score": wird beim Absenden ("submit") ausgeführt
if (highscoreForm) {
    highscoreForm.addEventListener('submit', function (event) {
        event.preventDefault(); // verhindert das Neuladen der Seite (Standardverhalten von Formularen)

        const playerName = nameInput.value.trim(); // trim() entfernt Leerzeichen am Rand
        if (playerName === '') {
            alert('Bitte gib einen Namen ein!');
            return;
        }

        addHighscore(playerName, state.score); // aktuellen Score speichern
        nameInput.value = '';                  // Eingabefeld leeren
    });
}



   //9. SPIEL ZURÜCKSETZEN
 
if (resetButton) {
    resetButton.addEventListener('click', function () {
        if (!confirm('Wirklich alles zurücksetzen (Cookies, Öfen und Highscores)?')) {
            return;
        }
        state = createDefaultState(); // frischer Startzustand
        saveState();
        render();
    });
}


  // 10. START
  // Beim Laden der Seite einmal alles anzeigen, damit der
  // gespeicherte Spielstand sofort sichtbar ist.

render();
