import { CreateMLCEngine } from "https://esm.run/@mlc-ai/web-llm";

const ui = {
    status: document.getElementById('status'),
    avatar: document.getElementById('avatar-image'),
    response: document.getElementById('response-output'),
    btnLoad: document.getElementById('btn-load'),
    btnAsk: document.getElementById('btn-ask'),
    progressBar: document.getElementById('progress-bar'),
    progressCont: document.getElementById('progress-container'),
    hardware: document.getElementById('hardware-stats'),
    selector: document.getElementById('model-selector'),
    scanBtn: document.getElementById('scan-btn'),
    promptInput: document.getElementById('prompt-input'),
};

let engine;
let selectedModel = ui.selector.value;

const analizarHardware = async () => {
    ui.hardware.innerText = "Escaneando GPU...";
    if (!navigator.gpu) {
        ui.hardware.innerHTML = "<span style='color:red'>❌ WebGPU no detectado. Actualice navegador.</span>";
        return;
    }

    try {
        const adapter = await navigator.gpu.requestAdapter();
        if (!adapter) {
            ui.hardware.innerHTML = "<span style='color:red'>❌ No se encontró adaptador gráfico.</span>";
            return;
        }

        const info = await adapter.requestAdapterInfo();
        const vramIndicator = Math.round(adapter.limits.maxBufferSize / (1024 * 1024 * 1024) * 10) / 10;

        let recomendacion = "🟢 Llama 3.2 1B / Gemma";
        if (vramIndicator > 2) recomendacion = "🟣 Puedes intentar Llama 3 8B";
        if (vramIndicator < 0.5) recomendacion = "🔴 Usa TinyLlama (Baja potencia)";

        ui.hardware.innerHTML = `
            <strong>GPU:</strong> ${info.vendor} (${info.architecture})<br>
            <strong>Potencia Relativa:</strong> ${vramIndicator} GB (buffer)<br>
            <strong>Recomendación:</strong> ${recomendacion}
        `;
    } catch (e) {
        ui.hardware.innerText = "Error al escanear: " + e.message;
    }
};

const cambiarModelo = () => {
    selectedModel = ui.selector.value;
    ui.status.innerText = `Modelo seleccionado: ${selectedModel}. Presione 'Cargar'.`;
    ui.btnLoad.disabled = false;
    ui.btnAsk.disabled = true;
    ui.btnLoad.innerText = "1. Cargar Nuevo Modelo";
    engine = null;
    ui.avatar.classList.remove('active');
};

const iniciarEngine = async () => {
    ui.btnLoad.disabled = true;
    ui.progressCont.style.display = 'block';
    ui.avatar.classList.remove('active');

    try {
        const initProgressCallback = (report) => {
            ui.progressBar.style.width = `${report.progress * 100}%`;
            if (report.text.includes("Fetching")) {
                ui.status.innerText = `📥 Descargando (${Math.round(report.progress * 100)}%)...`;
            } else if (report.text.includes("Loading")) {
                ui.status.innerText = `♻️ Cargando de Disco (${Math.round(report.progress * 100)}%)...`;
            } else {
                ui.status.innerText = report.text;
            }
        };

        engine = await CreateMLCEngine(selectedModel, { initProgressCallback });

        ui.status.innerText = "✅ SISTEMA ONLINE. MOTOR LISTO.";
        ui.status.style.color = "#00ff9d";
        ui.avatar.classList.add('active');
        ui.btnAsk.disabled = false;
        ui.btnLoad.innerText = "Modelo Cargado OK";
        ui.progressCont.style.display = 'none';
    } catch (err) {
        ui.status.innerText = "❌ Error: " + err.message;
        ui.btnLoad.disabled = false;
        console.error(err);
    }
};

const preguntar = async () => {
    const texto = ui.promptInput.value;
    if (!texto) return;
    if (!engine) {
        alert("Primero carga el modelo.");
        return;
    }

    ui.btnAsk.disabled = true;
    ui.avatar.classList.add('speaking');
    ui.response.innerHTML = "<span style='color:#00f3ff'>Procesando datos...</span>";

    try {
        const chunks = await engine.chat.completions.create({
            messages: [{ role: "user", content: texto }],
            n: 1,
            temperature: 0.5,
            max_tokens: 500,
        });
        ui.response.innerText = chunks.choices[0].message.content;
    } catch (err) {
        ui.response.innerText = "Error en inferencia: " + err.message;
    } finally {
        ui.btnAsk.disabled = false;
        ui.avatar.classList.remove('speaking');
    }
};

ui.scanBtn.addEventListener('click', analizarHardware);
ui.selector.addEventListener('change', cambiarModelo);
ui.btnLoad.addEventListener('click', iniciarEngine);
ui.btnAsk.addEventListener('click', preguntar);
