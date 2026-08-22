// ======================================
// CONFIGURACIÓN DE APIS EXTERNAS
// ======================================
// La API key real de WeatherAPI.com YA NO vive aquí ni en ningún
// archivo que el navegador descargue. Vive únicamente en
// /php/weatherapi-proxy.php, en el servidor (ProFreeHost).
//
// Este archivo solo define la ruta al proxy. Ajusta WEATHERAPI_PROXY_URL
// si subes el .php a una carpeta distinta de la raíz del sitio.

export const WEATHERAPI_PROXY_URL = "../../php/weatherapi-proxy.php";
