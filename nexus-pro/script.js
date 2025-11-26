import { CreateMLCEngine } from "https://esm.run/@mlc-ai/web-llm";

// Elementos UI
const ui = {
    estado: document.getElementById('estado'),
    avatar: document.getElementById('avatar-image'),
    respuesta: document.getElementById('respuesta'),
    btnLoad: document.getElementById('btn-load'),
    btnAsk: document.getElementById('btn-ask'),
    scanBtn: document.getElementById('scan-btn'),
    progressBar: document.getElementById('progress-bar'),
    progressCont: document.getElementById('progress-container'),
    hardware: document.getElementById('hardware-stats'),
    selector: document.getElementById('model-selector'),
    pregunta: document.getElementById('pregunta')
};

let engine;
let selectedModel = ui.selector.value;

// --- 1. ANÁLISIS DE HARDWARE ---
async function analyzeHardware() {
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
        // Estimación burda de VRAM basada en maxBufferSize (no es exacta pero sirve de indicador)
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

// --- 2. CAMBIO DE MODELO ---
function changeModel() {
    selectedModel = ui.selector.value;
    ui.estado.innerText = `Modelo seleccionado: ${selectedModel}. Presione 'Cargar'.`;
    ui.btnLoad.disabled = false;
    ui.btnAsk.disabled = true;
    ui.btnLoad.innerText = "1. Cargar Nuevo Modelo";
    // Reseteamos el motor para obligar a recargar si se cambia
    engine = null;
    ui.avatar.classList.remove('active');
};

// --- 3. INICIAR MOTOR (DESCARGA/CARGA) ---
async function startEngine() {
    ui.btnLoad.disabled = true;
    ui.progressCont.style.display = 'block';
    ui.avatar.classList.remove('active');

    try {
        if (engine) {
            await engine.unload();
        }
        const initProgressCallback = (report) => {
            ui.progressBar.style.width = `${report.progress * 100}%`;
            if (report.text.includes("Fetching")) {
                ui.estado.innerText = `📥 Descargando (${Math.round(report.progress * 100)}%)...`;
            } else if (report.text.includes("Loading")) {
                ui.estado.innerText = `♻️ Cargando de Disco (${Math.round(report.progress * 100)}%)...`;
            } else {
                ui.estado.innerText = report.text;
            }
        };

        engine = await CreateMLCEngine(selectedModel, { initProgressCallback });

        ui.estado.innerText = "✅ SISTEMA ONLINE. MOTOR LISTO.";
        ui.estado.style.color = "#00ff9d";
        ui.avatar.classList.add('active'); // Se enciende el avatar

        ui.btnAsk.disabled = false;
        ui.btnLoad.innerText = "Modelo Cargado OK";
        ui.progressCont.style.display = 'none';

    } catch (err) {
        ui.estado.innerText = "❌ Error: " + err.message;
        ui.btnLoad.disabled = false;
        console.error(err);
    }
};

// --- 4. PREGUNTAR ---
async function askQuestion() {
    const texto = ui.pregunta.value;
    if (!texto) return;
    if (!engine) { alert("Primero carga el modelo."); return; }

    ui.btnAsk.disabled = true;
    ui.avatar.classList.add('speaking');
    ui.respuesta.innerHTML = "<span style='color:#00f3ff'>Procesando datos...</span>";

    try {
        const chunks = await engine.chat.completions.create({
            messages: [{ role: "user", content: texto }],
            n: 1,
            temperature: 0.5,
            max_tokens: 500,
        });

        ui.respuesta.innerText = chunks.choices[0].message.content;

    } catch (err) {
        ui.respuesta.innerText = "Error en inferencia: " + err.message;
    } finally {
        ui.btnAsk.disabled = false;
        ui.avatar.classList.remove('speaking');
    }
};

ui.scanBtn.addEventListener('click', analyzeHardware);
ui.selector.addEventListener('change', changeModel);
ui.btnLoad.addEventListener('click', startEngine);
ui.btnAsk.addEventListener('click', askQuestion);
