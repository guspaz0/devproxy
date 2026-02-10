# Servidor Proxy con Electron + TypeScript

Servidor proxy con interfaz de tray icon para redirigir tráfico HTTP de manera fácil.

## Características

- 🔄 Servidor proxy HTTP/HTTPS configurable
- 🎯 Tray icon en la bandeja del sistema
- ⚙️ Configuración sencilla mediante menú contextual
- 💾 Persistencia de configuración
- 🚀 Inicio/parada del proxy con un click
- 🌙 Modo oscuro/claro
- 🛡️ Soporte para CORS
- 🔐 Soporte para SSL/HTTPS

## Requisitos

- Node.js 18 o superior
- npm o yarn

## Instalación

```bash
npm install
```

## Uso

### Desarrollo
```bash
npm run dev
```

### Compilar y ejecutar
```bash
npm start
```

## Configuración

La aplicación crea un icono en la bandeja del sistema con las siguientes opciones:

### Menú del Tray Icon:

- **Estado actual**: Muestra si el proxy está activo y en qué puerto
- **Iniciar/Detener Proxy**: Toggle para activar/desactivar el servidor
- **Configurar dirección destino**: Define la URL a donde redirigir el tráfico
- **Configurar puerto proxy**: Define el puerto donde escuchará el proxy
- **Configurar SSL**: Habilita/deshabilita soporte HTTPS con certificados auto-generados
- **Configurar CORS**: Habilita/deshabilita cabeceras CORS
- **Ver logs**: Muestra información del servidor
- **Modo Oscuro/Claro**: Cambia el tema de la aplicación
- **Salir**: Cierra la aplicación

### Configuración por defecto:

- **Puerto del proxy**: 8080
- **URL destino**: http://localhost:3000
- **HTTPS**: Deshabilitado por defecto
- **CORS**: Habilitado por defecto

## Cómo funciona

1. El proxy escucha en el puerto configurado (por defecto 8080)
2. Todo el tráfico HTTP/HTTPS que llegue a ese puerto se redirige a la URL destino
3. La configuración se guarda automáticamente y persiste entre sesiones
4. Si HTTPS está habilitado, también se redirige el tráfico HTTPS

## Ejemplo de uso

1. Inicia la aplicación
2. Haz clic derecho en el icono del tray
3. Selecciona "Configurar dirección destino" e ingresa `http://api.example.com`
4. Selecciona "Iniciar Proxy"
5. Ahora todas las peticiones a `http://localhost:8080` se redirigirán a `http://api.example.com`

## Estructura del proyecto

```
.
├── src/
│   ├── main.ts          # Archivo principal de Electron
│   ├── darkModeHandler.ts # Manejo del modo oscuro
│   ├── httpsServer.ts   # Servidor HTTPS
│   ├── showLogs.ts      # Ventana de logs
│   └── preload/         # Preload scripts
├── dist/                # Archivos compilados
├── package.json
├── tsconfig.json
└── README.md