(function () {
  "use strict";

  const STORAGE_KEY = "finanzasPersonales:v1";
  const LABEL_TOTAL_INGRESOS = "Total ingresos";
  const LABEL_TOTAL_GASTOS = "Total gastos";

  let state = {
    ingresos: [],
    gastos: [],
    modoFormulario: "detallado",
  };

  function generateId() {
    return (
      "id-" +
      Date.now().toString(36) +
      "-" +
      Math.random().toString(36).slice(2, 9)
    );
  }

  function defaultState() {
    return {
      ingresos: [],
      gastos: [],
      modoFormulario: "detallado",
    };
  }

  function parseImporteEspanol(texto) {
    if (texto === null || texto === undefined) {
      return NaN;
    }
    let s = String(texto).trim().replace(/\s/g, "");
    if (s === "") {
      return NaN;
    }
    if (s.indexOf(",") >= 0) {
      s = s.replace(/\./g, "").replace(",", ".");
    } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
      s = s.replace(/\./g, "");
    }
    return Number(s);
  }

  function formatEuros(valor) {
    let numero = Number(valor);
    if (!isFinite(numero)) {
      numero = 0;
    }
    return (
      numero.toLocaleString("es-ES", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }) + " €"
    );
  }

  function formatFechaHora(iso) {
    if (!iso || typeof iso !== "string") {
      return "Fecha no disponible";
    }
    const ms = Date.parse(iso);
    if (!isFinite(ms)) {
      return "Fecha no disponible";
    }
    return new Date(ms).toLocaleString("es-ES", {
      dateStyle: "short",
      timeStyle: "short",
    });
  }

  function mergeHistorialFilas() {
    const list = [];
    let i;
    for (i = 0; i < state.ingresos.length; i++) {
      const ing = state.ingresos[i];
      list.push({
        id: ing.id,
        tipo: "Ingreso",
        tipoOrden: 0,
        concepto: ing.concepto,
        importe: ing.importe,
        creadoEn: ing.creadoEn,
      });
    }
    for (i = 0; i < state.gastos.length; i++) {
      const gas = state.gastos[i];
      list.push({
        id: gas.id,
        tipo: "Gasto",
        tipoOrden: 1,
        concepto: gas.concepto,
        importe: gas.importe,
        creadoEn: gas.creadoEn,
      });
    }
    list.sort(function (a, b) {
      const ta = a.creadoEn ? Date.parse(a.creadoEn) : 0;
      const tb = b.creadoEn ? Date.parse(b.creadoEn) : 0;
      if (tb !== ta) {
        return tb - ta;
      }
      if (a.tipoOrden !== b.tipoOrden) {
        return a.tipoOrden - b.tipoOrden;
      }
      return String(a.id).localeCompare(String(b.id));
    });
    return list;
  }

  function crearCeldaTexto(texto) {
    const td = document.createElement("td");
    td.textContent = texto;
    return td;
  }

  function renderHistorial() {
    const tbody = historialCuerpo;
    if (!tbody) {
      return;
    }
    while (tbody.firstChild) {
      tbody.removeChild(tbody.firstChild);
    }
    const filas = mergeHistorialFilas();
    if (filas.length === 0) {
      const trVacio = document.createElement("tr");
      const tdVacio = document.createElement("td");
      tdVacio.colSpan = 4;
      tdVacio.className = "historial__celda historial__celda--vacio";
      tdVacio.textContent = "No hay movimientos registrados.";
      trVacio.appendChild(tdVacio);
      tbody.appendChild(trVacio);
      return;
    }
    let j;
    for (j = 0; j < filas.length; j++) {
      const f = filas[j];
      const tr = document.createElement("tr");
      tr.appendChild(crearCeldaTexto(formatFechaHora(f.creadoEn)));
      const tdTipo = document.createElement("td");
      const spanTipo = document.createElement("span");
      spanTipo.className =
        "historial__tipo " +
        (f.tipo === "Ingreso"
          ? "historial__tipo--ingreso"
          : "historial__tipo--gasto");
      spanTipo.textContent = f.tipo;
      tdTipo.appendChild(spanTipo);
      tr.appendChild(tdTipo);
      tr.appendChild(crearCeldaTexto(f.concepto));
      const tdImp = document.createElement("td");
      tdImp.className = "historial__importe";
      tdImp.textContent = formatEuros(f.importe);
      tr.appendChild(tdImp);
      tbody.appendChild(tr);
    }
  }

  function marcarAhoraIso() {
    return new Date().toISOString();
  }

  function sumarImportes(items) {
    let total = 0;
    for (let i = 0; i < items.length; i++) {
      total += items[i].importe;
    }
    return total;
  }

  function getTotals() {
    const ingresos = sumarImportes(state.ingresos);
    const gastos = sumarImportes(state.gastos);
    const balance = ingresos - gastos;
    return {
      ingresos: ingresos,
      gastos: gastos,
      balance: balance,
      ahorroMensual: balance,
    };
  }

  function loadState() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        state = defaultState();
        return;
      }
      const data = JSON.parse(raw);
      if (!data || typeof data !== "object") {
        state = defaultState();
        return;
      }
      state.ingresos = Array.isArray(data.ingresos) ? data.ingresos : [];
      state.gastos = Array.isArray(data.gastos) ? data.gastos : [];
      state.modoFormulario =
        data.modoFormulario === "rapido" ? "rapido" : "detallado";
      normalizarLineas(state.ingresos);
      normalizarLineas(state.gastos);
    } catch (e) {
      state = defaultState();
    }
  }

  function normalizarLineas(lineas) {
    for (let i = 0; i < lineas.length; i++) {
      const l = lineas[i];
      if (!l.id) {
        l.id = generateId();
      }
      l.concepto = typeof l.concepto === "string" ? l.concepto : "";
      l.importe =
        typeof l.importe === "number" && isFinite(l.importe) ? l.importe : 0;
      if (typeof l.creadoEn !== "string" || !l.creadoEn) {
        delete l.creadoEn;
      }
    }
  }

  function saveState() {
    try {
      const payload = JSON.stringify({
        ingresos: state.ingresos,
        gastos: state.gastos,
        modoFormulario: state.modoFormulario,
      });
      window.localStorage.setItem(STORAGE_KEY, payload);
    } catch (e) {
      // almacenamiento lleno o deshabilitado: no interrumpir la UI
    }
  }

  function setError(el, mensaje) {
    if (!el) {
      return;
    }
    if (mensaje) {
      el.textContent = mensaje;
      el.hidden = false;
    } else {
      el.textContent = "";
      el.hidden = true;
    }
  }

  function validarConcepto(concepto) {
    if (!concepto || !String(concepto).trim()) {
      return "Escribe un concepto.";
    }
    return "";
  }

  function validarImporteNoNegativo(num) {
    if (!isFinite(num)) {
      return "El importe no es un número válido.";
    }
    if (num < 0) {
      return "El importe no puede ser negativo.";
    }
    return "";
  }

  const elTotalIngresos = document.getElementById("total-ingresos");
  const elTotalGastos = document.getElementById("total-gastos");
  const elBalance = document.getElementById("total-balance");
  const elAhorro = document.getElementById("total-ahorro");
  const radiosModo = document.querySelectorAll('input[name="modo-formulario"]');
  const panelDetallado = document.getElementById("panel-detallado");
  const panelRapido = document.getElementById("panel-rapido");
  const listaIngresos = document.getElementById("lista-ingresos");
  const listaGastos = document.getElementById("lista-gastos");
  const formIngreso = document.getElementById("form-detallado-ingreso");
  const formGasto = document.getElementById("form-detallado-gasto");
  const inputIngresoConcepto = document.getElementById("input-ingreso-concepto");
  const inputIngresoImporte = document.getElementById("input-ingreso-importe");
  const inputGastoConcepto = document.getElementById("input-gasto-concepto");
  const inputGastoImporte = document.getElementById("input-gasto-importe");
  const errIngreso = document.getElementById("error-detallado-ingreso");
  const errGasto = document.getElementById("error-detallado-gasto");
  const formRapido = document.getElementById("form-rapido");
  const inputRapidoIngresos = document.getElementById("input-rapido-ingresos");
  const inputRapidoGastos = document.getElementById("input-rapido-gastos");
  const errRapido = document.getElementById("error-rapido");
  const botonReset = document.getElementById("boton-reset");
  const modalReset = document.getElementById("modal-reset");
  const modalCancelar = document.getElementById("modal-reset-cancelar");
  const modalConfirmar = document.getElementById("modal-reset-confirmar");
  const historialCuerpo = document.getElementById("historial-cuerpo");

  function renderSummary() {
    const t = getTotals();
    elTotalIngresos.textContent = formatEuros(t.ingresos);
    elTotalGastos.textContent = formatEuros(t.gastos);
    elBalance.textContent = formatEuros(t.balance);
    elBalance.classList.remove("resumen__valor--positivo", "resumen__valor--negativo");
    if (t.balance > 0) {
      elBalance.classList.add("resumen__valor--positivo");
    } else if (t.balance < 0) {
      elBalance.classList.add("resumen__valor--negativo");
    }
    elAhorro.textContent = formatEuros(t.ahorroMensual);
    elAhorro.classList.remove("resumen__valor--positivo", "resumen__valor--negativo");
    if (t.ahorroMensual > 0) {
      elAhorro.classList.add("resumen__valor--positivo");
    } else if (t.ahorroMensual < 0) {
      elAhorro.classList.add("resumen__valor--negativo");
    }
  }

  function crearBotonEliminar(tipo, id) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "lista-items__eliminar";
    btn.setAttribute("aria-label", "Eliminar concepto");
    btn.textContent = "Eliminar";
    btn.addEventListener("click", function (ev) {
      ev.preventDefault();
      eliminarLinea(tipo, id);
    });
    return btn;
  }

  function renderLista(ul, items, tipo) {
    while (ul.firstChild) {
      ul.removeChild(ul.firstChild);
    }
    if (items.length === 0) {
      const liVacio = document.createElement("li");
      liVacio.className = "lista-items__item lista-items__item--vacio";
      const span = document.createElement("span");
      span.className = "lista-items__concepto";
      span.textContent = "No hay conceptos. Añade uno con el formulario.";
      liVacio.appendChild(span);
      ul.appendChild(liVacio);
      return;
    }
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const li = document.createElement("li");
      li.className = "lista-items__item";
      const spanC = document.createElement("span");
      spanC.className = "lista-items__concepto";
      spanC.textContent = item.concepto;
      const spanI = document.createElement("span");
      spanI.className = "lista-items__importe";
      spanI.textContent = formatEuros(item.importe);
      li.appendChild(spanC);
      li.appendChild(spanI);
      li.appendChild(crearBotonEliminar(tipo, item.id));
      ul.appendChild(li);
    }
  }

  function eliminarLinea(tipo, id) {
    const arr = tipo === "ingreso" ? state.ingresos : state.gastos;
    const nuevo = [];
    for (let i = 0; i < arr.length; i++) {
      if (arr[i].id !== id) {
        nuevo.push(arr[i]);
      }
    }
    if (tipo === "ingreso") {
      state.ingresos = nuevo;
    } else {
      state.gastos = nuevo;
    }
    saveState();
    renderSummary();
    renderLista(listaIngresos, state.ingresos, "ingreso");
    renderLista(listaGastos, state.gastos, "gasto");
    sincronizarInputsRapidos();
    renderHistorial();
  }

  function sincronizarInputsRapidos() {
    const t = getTotals();
    const vacioIngresos = state.ingresos.length === 0 && t.ingresos === 0;
    const vacioGastos = state.gastos.length === 0 && t.gastos === 0;
    inputRapidoIngresos.value = vacioIngresos
      ? ""
      : t.ingresos.toLocaleString("es-ES", {
          minimumFractionDigits: 0,
          maximumFractionDigits: 2,
        });
    inputRapidoGastos.value = vacioGastos
      ? ""
      : t.gastos.toLocaleString("es-ES", {
          minimumFractionDigits: 0,
          maximumFractionDigits: 2,
        });
  }

  function aplicarModoUI() {
    const detallado = state.modoFormulario === "detallado";
    panelDetallado.hidden = !detallado;
    panelRapido.hidden = detallado;
    for (let i = 0; i < radiosModo.length; i++) {
      const r = radiosModo[i];
      r.checked = (detallado && r.value === "detallado") || (!detallado && r.value === "rapido");
    }
    if (!detallado) {
      sincronizarInputsRapidos();
    }
    setError(errIngreso, "");
    setError(errGasto, "");
    setError(errRapido, "");
  }

  function alCambiarModo(nuevoModo) {
    if (nuevoModo === state.modoFormulario) {
      return;
    }
    if (nuevoModo === "rapido") {
      state.modoFormulario = "rapido";
      saveState();
      aplicarModoUI();
      return;
    }
    // detallado: mantener líneas; si estaba en rápido ya están como una fila cada una
    state.modoFormulario = "detallado";
    saveState();
    aplicarModoUI();
  }

  function onSubmitIngreso(ev) {
    ev.preventDefault();
    setError(errIngreso, "");
    const concepto = inputIngresoConcepto.value;
    const msgC = validarConcepto(concepto);
    if (msgC) {
      setError(errIngreso, msgC);
      return;
    }
    const num = parseImporteEspanol(inputIngresoImporte.value);
    const msgI = validarImporteNoNegativo(num);
    if (msgI) {
      setError(errIngreso, msgI);
      return;
    }
    state.ingresos.push({
      id: generateId(),
      concepto: concepto.trim(),
      importe: num,
      creadoEn: marcarAhoraIso(),
    });
    inputIngresoConcepto.value = "";
    inputIngresoImporte.value = "";
    saveState();
    renderSummary();
    renderLista(listaIngresos, state.ingresos, "ingreso");
    sincronizarInputsRapidos();
    renderHistorial();
  }

  function onSubmitGasto(ev) {
    ev.preventDefault();
    setError(errGasto, "");
    const concepto = inputGastoConcepto.value;
    const msgC = validarConcepto(concepto);
    if (msgC) {
      setError(errGasto, msgC);
      return;
    }
    const num = parseImporteEspanol(inputGastoImporte.value);
    const msgI = validarImporteNoNegativo(num);
    if (msgI) {
      setError(errGasto, msgI);
      return;
    }
    state.gastos.push({
      id: generateId(),
      concepto: concepto.trim(),
      importe: num,
      creadoEn: marcarAhoraIso(),
    });
    inputGastoConcepto.value = "";
    inputGastoImporte.value = "";
    saveState();
    renderSummary();
    renderLista(listaGastos, state.gastos, "gasto");
    sincronizarInputsRapidos();
    renderHistorial();
  }

  function onSubmitRapido(ev) {
    ev.preventDefault();
    setError(errRapido, "");
    const ti = parseImporteEspanol(inputRapidoIngresos.value);
    const tg = parseImporteEspanol(inputRapidoGastos.value);
    const e1 = validarImporteNoNegativo(ti);
    if (e1) {
      setError(errRapido, "Total ingresos: " + e1);
      return;
    }
    const e2 = validarImporteNoNegativo(tg);
    if (e2) {
      setError(errRapido, "Total gastos: " + e2);
      return;
    }
    const instante = Date.now();
    state.ingresos = [
      {
        id: generateId(),
        concepto: LABEL_TOTAL_INGRESOS,
        importe: ti,
        creadoEn: new Date(instante).toISOString(),
      },
    ];
    state.gastos = [
      {
        id: generateId(),
        concepto: LABEL_TOTAL_GASTOS,
        importe: tg,
        creadoEn: new Date(instante + 1).toISOString(),
      },
    ];
    saveState();
    renderSummary();
    renderLista(listaIngresos, state.ingresos, "ingreso");
    renderLista(listaGastos, state.gastos, "gasto");
    sincronizarInputsRapidos();
    renderHistorial();
  }

  function abrirModalReset(ev) {
    if (ev) {
      ev.preventDefault();
    }
    if (modalReset && typeof modalReset.showModal === "function") {
      modalReset.showModal();
      modalConfirmar.focus();
    }
  }

  function cerrarModalReset() {
    if (modalReset && typeof modalReset.close === "function") {
      modalReset.close();
    }
  }

  function resetAll() {
    state = defaultState();
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch (e) {}
    saveState();
    inputIngresoConcepto.value = "";
    inputIngresoImporte.value = "";
    inputGastoConcepto.value = "";
    inputGastoImporte.value = "";
    aplicarModoUI();
    renderSummary();
    renderLista(listaIngresos, state.ingresos, "ingreso");
    renderLista(listaGastos, state.gastos, "gasto");
    sincronizarInputsRapidos();
    renderHistorial();
    cerrarModalReset();
  }

  function onConfirmarReset(ev) {
    ev.preventDefault();
    resetAll();
  }

  function onCancelarReset(ev) {
    ev.preventDefault();
    cerrarModalReset();
  }

  function initRadios() {
    for (let i = 0; i < radiosModo.length; i++) {
      radiosModo[i].addEventListener("change", function () {
        if (this.checked) {
          alCambiarModo(this.value === "rapido" ? "rapido" : "detallado");
        }
      });
    }
  }

  function init() {
    loadState();
    initRadios();
    aplicarModoUI();
    renderSummary();
    renderLista(listaIngresos, state.ingresos, "ingreso");
    renderLista(listaGastos, state.gastos, "gasto");
    sincronizarInputsRapidos();
    renderHistorial();

    formIngreso.addEventListener("submit", onSubmitIngreso);
    formGasto.addEventListener("submit", onSubmitGasto);
    formRapido.addEventListener("submit", onSubmitRapido);

    botonReset.addEventListener("click", abrirModalReset);
    modalCancelar.addEventListener("click", onCancelarReset);
    modalConfirmar.addEventListener("click", onConfirmarReset);

  }

  init();
})();
