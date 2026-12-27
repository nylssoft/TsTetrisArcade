const help = {
    en: `<h3>Goal and levels</h3>
<p>Arrange the falling pieces to complete horizontal lines. Clear the number shown under Remaining to complete a level. The target changes between levels; the first level requires five lines.</p>
<p>After a level is completed, a bonus is awarded as the marker travels down the empty space above the stack. The next level starts with a fresh board, sometimes with a preset pattern. Later levels can also add individual blocks or incomplete rows while the stack is low.</p>
<p>The game ends when a new piece cannot enter the board. The colored bars show how many pieces of each type have appeared in the current level.</p>
<h3>Scoring</h3>
<p>Clearing one, two, three or four lines at once awards 40, 100, 300 or 1200 points, respectively, multiplied by the displayed level. The level-completion bonus adds 50 times the displayed level for each step of the marker.</p>
<h3>Keyboard controls</h3>
<ul>
<li><strong>Left / Right:</strong> move the piece.</li>
<li><strong>Up or A:</strong> rotate the piece.</li>
<li><strong>Down or Space:</strong> start a fast drop. Press a different key to stop it.</li>
<li><strong>P:</strong> pause or resume.</li>
<li><strong>H:</strong> open help.</li>
<li><strong>L:</strong> advance to the next level and reset the score and line count.</li>
</ul>
<h3>Touch controls</h3>
<p>Use the on-screen arrows. Alternatively, tap near the piece to rotate it, swipe down on it to drop, or touch to either side to move it.</p>
<h3>Gamepad controls</h3>
<p>Use the D-pad or left stick to move. A / Cross or up rotates once per press and starts the first game. Down starts fast drop; another direction or rotation stops it. Start / Options pauses. Press a controller button to make it visible, then configure it below if needed. Release and use each selected control again to confirm it. Mappings are saved in this browser.</p>`,
    de: `<h3>Spielziel und Level</h3>
<p>Ordne die fallenden Steine so an, dass waagerechte Reihen voll werden. Entferne die unter Verbleibend angezeigte Anzahl von Reihen, um ein Level abzuschließen. Das Ziel ist je nach Level unterschiedlich; im ersten Level sind es fünf Reihen.</p>
<p>Nach einem abgeschlossenen Level gibt es Bonuspunkte, während sich die Markierung durch den freien Raum über dem Stapel bewegt. Das nächste Level beginnt mit einem neuen Spielfeld, manchmal mit einem vorgegebenen Muster. In späteren Leveln können auch einzelne Steine oder unvollständige Reihen hinzukommen, solange der Stapel niedrig ist.</p>
<p>Das Spiel endet, wenn kein neuer Stein mehr auf das Spielfeld passt. Die farbigen Balken zeigen, wie viele Steine jedes Typs im aktuellen Level erschienen sind.</p>
<h3>Punkte</h3>
<p>Für eine, zwei, drei oder vier gleichzeitig entfernte Reihen gibt es 40, 100, 300 beziehungsweise 1200 Punkte, multipliziert mit dem angezeigten Level. Der Levelbonus bringt für jeden Schritt der Markierung 50 Punkte mal das angezeigte Level.</p>
<h3>Tastatursteuerung</h3>
<ul>
<li><strong>Links / Rechts:</strong> Stein bewegen.</li>
<li><strong>Hoch oder A:</strong> Stein drehen.</li>
<li><strong>Runter oder Leertaste:</strong> schnelles Fallen starten. Eine andere Taste stoppt es.</li>
<li><strong>P:</strong> pausieren oder fortsetzen.</li>
<li><strong>H:</strong> Hilfe öffnen.</li>
<li><strong>L:</strong> zum nächsten Level wechseln und Punkte sowie Reihenzahl zurücksetzen.</li>
</ul>
<h3>Touchsteuerung</h3>
<p>Verwende die Pfeile auf dem Bildschirm. Alternativ tippe nahe am Stein, um ihn zu drehen, wische auf ihm nach unten, um ihn fallen zu lassen, oder berühre das Spielfeld seitlich vom Stein, um ihn zu bewegen.</p>
<h3>Gamepad-Steuerung</h3>
<p>Bewege mit Steuerkreuz oder linkem Stick. A / Kreuz oder Oben dreht einmal pro Betätigung und startet das erste Spiel. Unten startet schnelles Fallen; eine andere Richtung oder Drehung stoppt es. Start / Options pausiert. Drücke eine Controller-Taste, damit er erkannt wird, und konfiguriere ihn bei Bedarf unten. Lass jedes gewählte Bedienelement los und betätige es zur Bestätigung erneut. Die Belegung wird in diesem Browser gespeichert.</p>`,
};

export function getHelpText(language: "de" | "en"): string {
    return help[language];
}
