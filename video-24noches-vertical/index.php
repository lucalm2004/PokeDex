<?php
// Sirve la animación de 24noches como página web: php -S localhost:8000 y abrir /index.php
// La pieza vive en index.html (HTML + CSS + JS con GSAP); aquí solo se le añade el reproductor.
// Clic en la página para empezar con sonido.
$html = file_get_contents(__DIR__ . '/index.html');
$player = '<script src="player.js?v=' . filemtime(__DIR__ . '/player.js') . '"></script>' . "\n";
header('Content-Type: text/html; charset=utf-8');
echo str_replace('</body>', $player . '</body>', $html);
