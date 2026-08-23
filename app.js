// Substitua pela URL da implantação do seu Google Apps Script
const API_URL = "https://script.google.com/macros/s/AKfycbyq1FUrydY49_jD75PI2oApFC8Ry1WKKfGR58eVWz7mIFU3atolLAwIXPd9aQ2JIIC0ng/exec";

let produtos = [];
let produtosFiltrados = [];
let carrinho = [];

document.addEventListener("DOMContentLoaded", () => {
  verificarRota();
  window.addEventListener("hashchange", verificarRota);
});

// Gerenciamento de Visibilidade e Sessão Mantida no F5
function verificarRota() {
  const isAdmin = window.location.hash === "#admin";
  document.getElementById("view-cliente").style.display = isAdmin ? "none" : "block";
  document.getElementById("view-admin").style.display = isAdmin ? "block" : "none";

  if (isAdmin) {
    const pinSalvo = localStorage.getItem("docemel_admin_pin");
    if (pinSalvo) {
      document.getElementById("admin-login").style.display = "none";
      document.getElementById("admin-dashboard").style.display = "block";
      carregarPedidosAdmin();
    } else {
      document.getElementById("admin-login").style.display = "block";
      document.getElementById("admin-dashboard").style.display = "none";
    }
  } else {
    buscarProdutos();
  }
}

// --- CLIENTE ---
async function buscarProdutos() {
  const loadingEl = document.getElementById("loading");

  try {
    const res = await fetch(`${API_URL}?action=getProdutos`, { method: "GET", redirect: "follow" });
    if (!res.ok) throw new Error("Erro HTTP");

    produtos = await res.json();
    produtosFiltrados = [...produtos];

    if (loadingEl) loadingEl.style.display = "none";
    renderizarProdutos();
  } catch (err) {
    if (loadingEl) loadingEl.innerHTML = "<p style='color:red;'>Erro ao carregar cardápio.</p>";
  }
}

function renderizarProdutos() {
  const gridEl = document.getElementById("produtos-grid");
  if (!gridEl) return;
  
  gridEl.innerHTML = "";
  if (!Array.isArray(produtosFiltrados) || produtosFiltrados.length === 0) {
    gridEl.innerHTML = `<p style="grid-column: 1/-1; color: var(--text-muted);">Nenhum produto encontrado.</p>`;
    return;
  }

  produtosFiltrados.forEach((prod) => {
    const card = document.createElement("div");
    card.className = "produto-card";
    card.innerHTML = `
      <img class="produto-img" src="${prod.imagem_url || 'https://via.placeholder.com/300x200?text=Sem+Foto'}" alt="${prod.nome}">
      <div class="produto-info">
        <h3 style="font-size: 1rem;">${prod.nome}</h3>
        <p style="color: var(--primary-honey); font-weight: bold; margin-top: 5px;">R$ ${Number(prod.preco).toFixed(2).replace('.', ',')}</p>
      </div>
    `;
    gridEl.appendChild(card);
  });
}

function filtrarProdutos() {
  const input = document.getElementById("search-input");
  const termo = input ? input.value.toLowerCase() : "";

  produtosFiltrados = produtos.filter(p => p.nome && p.nome.toLowerCase().includes(termo));
  renderizarProdutos();
}

// --- ADMINISTRAÇÃO ---
function autenticarAdmin() {
  const pinInput = document.getElementById("admin-pin").value;
  if (!pinInput) return;

  localStorage.setItem("docemel_admin_pin", pinInput);
  document.getElementById("admin-login").style.display = "none";
  document.getElementById("admin-dashboard").style.display = "block";
  carregarPedidosAdmin();
}

function sairAdmin() {
  localStorage.removeItem("docemel_admin_pin");
  window.location.hash = "";
}

function mudarTabAdmin(tab) {
  document.getElementById("tab-pedidos").style.display = tab === "pedidos" ? "block" : "none";
  document.getElementById("tab-produtos").style.display = tab === "produtos" ? "block" : "none";
  document.getElementById("tab-pedidos-btn").classList.toggle("active", tab === "pedidos");
  document.getElementById("tab-produtos-btn").classList.toggle("active", tab === "produtos");
}

async function carregarPedidosAdmin() {
  const listEl = document.getElementById("admin-pedidos-list");
  const pinSalvo = localStorage.getItem("docemel_admin_pin");
  
  if (!pinSalvo) {
    document.getElementById("admin-login").style.display = "block";
    document.getElementById("admin-dashboard").style.display = "none";
    return;
  }

  listEl.innerHTML = "<p>Carregando pedidos...</p>";

  try {
    const res = await fetch(`${API_URL}?action=getPedidos&pin=${encodeURIComponent(pinSalvo)}`, { method: "GET", redirect: "follow" });
    const pedidos = await res.json();

    if (pedidos.status === "error") {
      listEl.innerHTML = `<p style="color:red;">Erro: ${pedidos.message}</p>`;
      if (pedidos.message === "PIN inválido.") {
        localStorage.removeItem("docemel_admin_pin");
        setTimeout(() => verificarRota(), 1500);
      }
      return;
    }

    if (!Array.isArray(pedidos) || pedidos.length === 0) {
      listEl.innerHTML = "<p style='color:var(--text-muted);'>Nenhum pedido na aba Pedidos.</p>";
      return;
    }

    listEl.innerHTML = "";
    pedidos.forEach(p => {
      const card = document.createElement("div");
      card.className = "pedido-card-admin";
      card.innerHTML = `
        <div class="pedido-header-admin">
          <strong>${p.cliente} (${p.whatsapp})</strong>
          <span class="badge-status">${p.status}</span>
        </div>
        <p style="margin: 6px 0;"><strong>Itens:</strong> ${p.itens}</p>
        <p style="margin: 6px 0;"><strong>Obs:</strong> ${p.obs || 'Nenhuma'}</p>
        <p style="margin: 6px 0;"><strong>Total:</strong> R$ ${p.total}</p>
        <div style="margin-top: 10px; display: flex; gap: 8px;">
          <button class="btn-pedir" onclick="atualizarStatus(${p.rowId}, 'Em Preparo')">Em Preparo</button>
          <button class="btn-pedir" onclick="atualizarStatus(${p.rowId}, 'Concluído')">Concluir</button>
        </div>
      `;
      listEl.appendChild(card);
    });

  } catch (err) {
    listEl.innerHTML = "<p style='color:red;'>Erro ao carregar pedidos. Tente atualizar a página.</p>";
  }
}

async function atualizarStatus(rowId, novoStatus) {
  const pinSalvo = localStorage.getItem("docemel_admin_pin");
  await fetch(API_URL, {
    method: "POST",
    body: JSON.stringify({ action: "atualizarStatusPedido", pin: pinSalvo, rowId: rowId, novoStatus: novoStatus })
  });
  carregarPedidosAdmin();
}

// Converte arquivo File para dados em Base64
function converterArquivoParaBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = error => reject(error);
  });
}

// Cadastro do produto com envio da imagem para o Google Drive
async function cadastrarNovoProduto(e) {
  e.preventDefault();
  const btn = document.getElementById("btn-cadastrar-prod");
  const fileInput = document.getElementById("prod-imagem-file");
  
  if (!fileInput.files || fileInput.files.length === 0) {
    exibirAlerta("Atenção", "Por favor, selecione uma imagem.");
    return;
  }

  btn.disabled = true;
  btn.innerText = "Processando e enviando imagem...";

  const pinSalvo = localStorage.getItem("docemel_admin_pin");
  const file = fileInput.files[0];

  try {
    const base64Data = await converterArquivoParaBase64(file);

    const produtoData = {
      action: "cadastrarProduto",
      pin: pinSalvo,
      nome: document.getElementById("prod-nome").value,
      preco: document.getElementById("prod-preco").value,
      categoria: document.getElementById("prod-categoria").value,
      imagemBase64: base64Data,
      nomeArquivo: file.name,
      mimeType: file.type
    };

    const res = await fetch(API_URL, {
      method: "POST",
      body: JSON.stringify(produtoData)
    });
    
    const json = await res.json();

    if (json.status === "success") {
      exibirAlerta("Sucesso", "Produto e imagem cadastrados com sucesso!");
      document.getElementById("form-novo-produto").reset();
    } else {
      exibirAlerta("Erro", json.message || "Erro ao cadastrar produto.");
    }
  } catch (err) {
    console.error(err);
    exibirAlerta("Erro", "Ocorreu uma falha no envio do produto.");
  } finally {
    btn.disabled = false;
    btn.innerText = "Cadastrar Produto";
  }
}

function exibirAlerta(titulo, msg) {
  document.getElementById("modal-titulo").innerText = titulo;
  document.getElementById("modal-mensagem").innerText = msg;
  document.getElementById("modal-sucesso").classList.add("active");
}

function fecharModalSucesso() {
  document.getElementById("modal-sucesso").classList.remove("active");
}