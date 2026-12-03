<?php
// Sirve la animación de 24noches como página web: php -S localhost:8000 y abrir /index.php
// La pieza vive en index.html (HTML + CSS + JS con GSAP); aquí solo se le añade el reproductor.
$html = file_get_contents(__DIR__ . '/index.html');
$music = file_exists(__DIR__ . '/assets/music.mp3') ? 'assets/music.mp3' : '';
$player = '<script>window.__MUSIC = ' . json_encode($music) . ';</script>' . "\n"
        . '<script src="player.js?v=' . filemtime(__DIR__ . '/player.js') . '"></script>' . "\n";
header('Content-Type: text/html; charset=utf-8');
echo str_replace('</body>', $player . '</body>', $html);
