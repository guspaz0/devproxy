// Wait for the DOM to be fully loaded
window.onload = () => {
    // Sample configuration data (in a real app, this would come from your config)
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        document.body.classList.add('dark-mode');
    }

    const port = document.getElementById('port');
    const url = document.getElementById('url');
    const status = document.getElementById('status')
    const config = document.getElementById('config');

    window.proxyApi.getProxyConfig()
    .then(data => {
        console.log(data); // TODO: remove this line
        port.textContent = `Puerto del proxy: ${data.proxyPort}`;
        url.textContent = `URL destino: ${data.targetUrl}`;
        status.textContent = `Estado: ${data.isRunning ? 'Ejecutándose' : 'Detenido'}`;
        config.textContent = `Archivo de configuración: ${data.configPath}`;
    })

    window.proxyApi.onConsoleLog((data) => {
        addOutput(data);
    });

    let lineCount = 0;
    const outputContainer = document.getElementById('outputContainer');
    const lineCountEl = document.getElementById('lineCount');

    // ANSI color map
    const ansiColors = {
        '30': '#000000', '31': '#cd3131', '32': '#0dbc79', '33': '#e5e510',
        '34': '#2472c8', '35': '#bc3fbc', '36': '#11a8cd', '37': '#e5e5e5',
        '90': '#666666', '91': '#f14c4c', '92': '#23d18b', '93': '#f5f543',
        '94': '#3b8eea', '95': '#d670d6', '96': '#29b8db', '97': '#ffffff',
        '40': '#000000', '41': '#cd3131', '42': '#0dbc79', '43': '#e5e510',
        '44': '#2472c8', '45': '#bc3fbc', '46': '#11a8cd', '47': '#e5e5e5',
        '100': '#666666', '101': '#f14c4c', '102': '#23d18b', '103': '#f5f543',
        '104': '#3b8eea', '105': '#d670d6', '106': '#29b8db', '107': '#ffffff'
    };

    // Convert ANSI codes to HTML
    function ansiToHtml(text) {
        let html = '';
        let currentStyles = [];
        
        // Split by ANSI escape sequences
        const parts = text.split(/\x1b\[([0-9;]+)m/g);
        
        for (let i = 0; i < parts.length; i++) {
            if (i % 2 === 0) {
                // Text content
                if (currentStyles.length > 0) {
                    html += `<span style="${currentStyles.join(';')}">${escapeHtml(parts[i])}</span>`;
                } else {
                    html += escapeHtml(parts[i]);
                }
            } else {
                // ANSI codes
                const codes = parts[i].split(';');
                currentStyles = [];
                
                for (const code of codes) {
                    if (code === '0' || code === '') {
                        // Reset
                        currentStyles = [];
                    } else if (code === '1') {
                        // Bold
                        currentStyles.push('font-weight:bold');
                    } else if (code === '3') {
                        // Italic
                        currentStyles.push('font-style:italic');
                    } else if (code === '4') {
                        // Underline
                        currentStyles.push('text-decoration:underline');
                    } else if (ansiColors[code]) {
                        // Foreground color (30-37, 90-97)
                        if (code.startsWith('3') || code.startsWith('9')) {
                            currentStyles.push(`color:${ansiColors[code]}`);
                        }
                        // Background color (40-47, 100-107)
                        else if (code.startsWith('4') || code.startsWith('10')) {
                            currentStyles.push(`background-color:${ansiColors[code]}`);
                        }
                    }
                }
            }
        }
        
        return html;
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    function addOutput(text) {
        // Remove empty state on first output
        const emptyState = outputContainer.querySelector('.empty-state');
        if (emptyState) {
            emptyState.remove();
        }

        const lines = text.split('\n');
        lines.forEach(line => {
            if (line.trim()) {
                const lineEl = document.createElement('div');
                lineEl.className = 'output-line';
                
                // Strip ANSI codes for detection
                const plainText = line.replace(/\x1b\[[0-9;]+m/g, '');
                
                // Detect line type (only if no ANSI colors present)
                if (!line.includes('\x1b[')) {
                    if (plainText.toLowerCase().includes('error')) {
                        lineEl.classList.add('error');
                    } else if (plainText.toLowerCase().includes('warning')) {
                        lineEl.classList.add('warning');
                    } else if (plainText.toLowerCase().includes('info')) {
                        lineEl.classList.add('info');
                    }
                }

                const timestamp = document.createElement('span');
                timestamp.className = 'timestamp';
                timestamp.textContent = new Date().toLocaleTimeString();

                lineEl.appendChild(timestamp);

                // Convert ANSI to HTML and insert
                const contentSpan = document.createElement('span');
                contentSpan.innerHTML = ansiToHtml(line);
                lineEl.appendChild(contentSpan);
                
                outputContainer.appendChild(lineEl);

                lineCount++;
                updateLineCount();

                // Auto-scroll to bottom
                outputContainer.scrollTop = outputContainer.scrollHeight;
            }
        });
    }

    function updateLineCount() {
        lineCountEl.textContent = `${lineCount} line${lineCount !== 1 ? 's' : ''}`;
    }

};