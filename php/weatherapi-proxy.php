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

$context = stream_context_create([
    "http" => [
        "timeout" => 8, // segundos, para no dejar la tablet esperando si WeatherAPI no responde
    ]
]);

$response = @file_get_contents($url, false, $context);

// ---------- CORS: permite que tu propio dashboard llame a este proxy ----------
header('Access-Control-Allow-Origin: *');
header('Content-Type: application/json; charset=utf-8');

if ($response === false) {
    http_response_code(502);
    echo json_encode(["error" => "No se pudo contactar a WeatherAPI.com."]);
    exit;
}

// Reenviamos tal cual la respuesta de WeatherAPI.com al navegador
echo $response;
