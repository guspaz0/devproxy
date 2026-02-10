function savePort() {
    const port = parseInt(document.getElementById('portInput').value);
    if (port && port > 0 && port < 65536) {
        window.proxyApi.setProxyPort(port);
        window.close();
    }
}

window.onload = () => {
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        document.body.classList.add('dark-mode');
    }

    const saveBtn = document.getElementById('save')
    saveBtn.addEventListener('click', savePort)

    const cancelBtn = document.getElementById('cancel')
    cancelBtn.addEventListener('click', () => window.close())

    const input = document.getElementById('portInput')
    input.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') savePort();
    });

    window.proxyApi.getProxyConfig()
    .then(data => {
        console.log(data); // TODO: remove this line
        input.value = data.proxyPort;
    });

}