<?php
/**
 * ======================================
 * PROXY DE WEATHERAPI.COM
 * ======================================
 * Este archivo vive en el servidor (ProFreeHost) y es el único lugar
 * donde aparece la API key real. El navegador nunca la ve: solo llama
 * a este archivo pasando lat/lon, y este archivo llama a WeatherAPI.com
 * por detrás y reenvía la respuesta.
 *
 * Uso desde el JS del navegador:
 *   fetch("/weatherapi-proxy.php?lat=25.80&lon=-100.31")
 */

// 🔑 La key SOLO vive aquí, en el servidor. Nunca se envía al navegador.
$API_KEY = "ed8670592e7f4084bbb182639262006";

// ---------- Validación básica de entrada ----------
$lat = isset($_GET['lat']) ? floatval($_GET['lat']) : null;
$lon = isset($_GET['lon']) ? floatval($_GET['lon']) : null;

if ($lat === null || $lon === null || $lat < -90 || $lat > 90 || $lon < -180 || $lon > 180) {
    http_response_code(400);
    header('Content-Type: application/json');
    echo json_encode(["error" => "Parámetros lat/lon inválidos o faltantes."]);
    exit;
}

// ---------- Llamada real a WeatherAPI.com (con la key oculta) ----------
$url = "https://api.weatherapi.com/v1/forecast.json?"
     . "key=" . urlencode($API_KEY)
     . "&q=" . urlencode($lat . "," . $lon)
     . "&days=3&aqi=no&alerts=no";

// ---------- Caché en servidor (5 min) ----------
// Varios dispositivos/pestañas pidiendo la misma ciudad comparten una
// sola llamada a WeatherAPI.com (menos consumo de cuota y más rápido).
// Si el servidor no permite escribir en la carpeta temporal, simplemente
// se omite la caché y todo funciona igual que antes.
$CACHE_TTL = 300;
$cacheFile = sys_get_temp_dir() . "/wapi_" . md5(round($lat, 2) . "," . round($lon, 2)) . ".json";

header('Content-Type: application/json; charset=utf-8');
// Sin "Access-Control-Allow-Origin": el dashboard llama a este archivo
// desde su mismo dominio, y así nadie más puede usar tu key desde otro sitio.

if (is_readable($cacheFile) && (time() - filemtime($cacheFile)) < $CACHE_TTL) {
    $cached = @file_get_contents($cacheFile);
    if ($cached !== false && $cached !== "") {
        echo $cached;
        exit;
    }
}

$context = stream_context_create([
    "http" => [
        "timeout" => 8, // segundos, para no dejar la tablet esperando si WeatherAPI no responde
    ]
]);

$response = @file_get_contents($url, false, $context);

if ($response === false) {
    // Si hay una copia vieja, es mejor servirla que dejar al dashboard sin segunda fuente
    $stale = is_readable($cacheFile) ? @file_get_contents($cacheFile) : false;
    if ($stale !== false && $stale !== "") {
        echo $stale;
        exit;
    }
    http_response_code(502);
    echo json_encode(["error" => "No se pudo contactar a WeatherAPI.com."]);
    exit;
}

@file_put_contents($cacheFile, $response, LOCK_EX);

// Reenviamos tal cual la respuesta de WeatherAPI.com al navegador
echo $response;