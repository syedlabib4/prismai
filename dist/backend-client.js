// Browser code contains no provider or database credentials.
let backendReady = false, providerCatalog = [], conversationId = null, sending = false;
async function api(path, options = {}) {
  const response = await fetch('/api/' + path, {
    credentials: 'same-origin', ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers }
  });
  let data;
  try { data = await response.json(); } catch { throw new Error('Backend unavailable on this deployment.'); }
  if (!response.ok) {
    const details = data.attempts?.map(a => `${a.provider}: ${a.error}`).join(' ');
    throw new Error((data.error || 'Request failed.') + (details ? ' ' + details : ''));
  }
  return data;
}
function modelOptions() {
  return '<option value="adaptive">✧ Adaptive routing</option>' + providerCatalog.map(p => `<option value="${escape(p.id)}" ${p.configured ? '' : 'disabled'}>${escape(p.label)}${p.configured ? '' : ' · unavailable'}</option>`).join('');
}
const localHome = screenHome;
screenHome = function () {
  localHome();
  $('#model').innerHTML = modelOptions();
  $('#prompt').placeholder = 'Ask a question or explore an idea with your connected models…';
  $('#chat').setAttribute('aria-live', 'polite');
  const providerNote = document.querySelector('.model-note');
  if (providerNote) providerNote.textContent = 'Task-based routing with fallback. Provider output is not independently verified.';
  const list = document.querySelector('.model-list');
  if (list) list.innerHTML = ['Groq', 'OpenRouter', 'Mistral', 'Cloudflare', 'Google'].map(x => `<span>✧ ${x}</span>`).join('');
  const caption = document.querySelector('.bottom-grid .section-heading span');
  if (caption) caption.textContent = '5 provider integrations';
};
send = async function () {
  if (sending) return;
  const prompt = $('#prompt'), button = $('#send');
  const raw = prompt.value.trim();
  if (!raw) return;
  if (!backendReady) { toast('Backend is not connected. Your message has not been sent.'); return; }
  const clean = protect(raw), provider = $('#model').value;
  messages.push({ role: 'user', text: clean });
  prompt.value = '';
  paintChat();
  sending = true; button.disabled = true; button.textContent = '…';
  try {
    const answer = await api('chat', { method: 'POST', body: JSON.stringify({ messages: messages.map(({role,text}) => ({role,text})), provider, masking, conversationId }) });
    conversationId = answer.conversationId;
    messages.push({ role: 'assistant', text: answer.text });
    if ($('#chat')) { paintChat(); $('#chat').insertAdjacentHTML('beforeend', `<p class="tiny">${escape(answer.provider)} · ${escape(answer.model)} · ${(answer.latencyMs/1000).toFixed(2)}s · ${answer.saved ? 'Saved to MongoDB' : 'Not saved'} · Not independently verified</p>`); }
    await refreshHistory();
    if (answer.warning) toast(answer.warning);
  } catch (error) {
    // Remove the unsent turn so retrying does not create consecutive user messages.
    messages.pop();
    if (page === 'workspace') { paintChat(); $('#prompt').value = raw; }
    toast(error.message);
  } finally {
    sending = false;
    if ($('#send')) { $('#send').disabled = false; $('#send').textContent = '↑'; }
  }
};
async function refreshHistory() {
  const data = await api('conversations');
  history = data.conversations;
  paintRecent();
}
screenCompare = function () {
  main.innerHTML = heading('Every perspective, side by side.', 'Send the same question to selected providers and compare their actual responses.') + `<div class="notice">Each selected provider receives your question. Responses are not independently verified. Quotas and credits apply.</div><label class="field">Your question<textarea id="question" rows="3" placeholder="What would you like to compare?"></textarea></label><div class="tabs" style="flex-wrap:wrap">${providerCatalog.map((p,i) => `<label><input type="checkbox" class="provider" value="${p.id}" ${i < 2 ? 'checked' : ''} ${p.configured ? '' : 'disabled'}> ${escape(p.label)}</label>`).join('')}</div><button class="primary" id="run-compare">Compare live responses ↗</button><div id="comparison" style="margin-top:24px" aria-live="polite"></div>`;
  $('#run-compare').onclick = async () => {
    if (!backendReady) { toast('Backend is not connected.'); return; }
    const selected = [...document.querySelectorAll('.provider:checked')].map(x => x.value);
    const question = $('#question').value.trim();
    if (!selected.length || !question) { toast('Enter a question and select at least one provider.'); return; }
    const button = $('#run-compare'), target = $('#comparison');
    button.disabled = true; button.textContent = 'Waiting for providers…';
    target.innerHTML = '<div class="panel muted">Requesting live responses. Each provider has a 40-second timeout.</div>';
    try {
      const data = await api('compare', { method: 'POST', body: JSON.stringify({ question, providers: selected, masking }) });
      target.innerHTML = `<div class="cols">${data.results.map(r => `<div class="panel"><span class="badge">${escape(r.provider)} · ${r.ok ? 'live response' : 'failed'}</span><div class="answer">${escape(r.ok ? r.text : r.error)}</div><p class="tiny">${escape(r.model || '')} · ${(r.latencyMs/1000).toFixed(2)}s${r.tokens ? ' · '+r.tokens+' tokens' : ''}</p></div>`).join('')}</div><div class="notice">${escape(data.verification)}</div>`;
    } catch (error) { target.textContent = error.message; }
    finally { button.disabled = false; button.textContent = 'Compare live responses ↗'; }
  };
};
const localKnowledge = screenKnowledge;
screenKnowledge = function () {
  localKnowledge();
  document.querySelector('.page-head .sub').textContent = 'Documents are saved to MongoDB for this browser session. Search retrieves exact matching excerpts.';
  document.querySelector('.drop .muted').textContent = 'Upload text or Markdown to your private workspace. Files are stored in MongoDB; they are not sent to model providers.';
  $('#docs').onchange = async e => {
    if (!backendReady) { toast('Backend is not connected.'); return; }
    for (const file of e.target.files) {
      if (file.size > 2000000) { toast('Document must be smaller than 2 MB.'); continue; }
      try {
        const data = await api('documents', { method: 'POST', body: JSON.stringify({ name: file.name, text: await file.text() }) });
        docs.unshift(data.document); paintDocs();
      } catch (error) { toast(error.message); }
    }
    e.target.value = '';
  };
};
document.addEventListener('click', async e => {
  const remove = e.target.closest('[data-remove]');
  if (remove) {
    e.stopImmediatePropagation();
    const doc = docs[Number(remove.dataset.remove)];
    if (!doc?._id) return;
    try { await api('documents/' + encodeURIComponent(doc._id), { method: 'DELETE' }); docs = docs.filter(x => x._id !== doc._id); paintDocs(); if ($('#results')) $('#results').innerHTML = ''; }
    catch (error) { toast(error.message); }
  }
  const old = e.target.closest('[data-history]');
  if (old && sending) { e.stopImmediatePropagation(); toast('Wait for the current response before opening another conversation.'); return; }
  if (old && !sending) conversationId = history[Number(old.dataset.history)].id || null;
}, true);
const localPrivacy = screenPrivacy;
screenPrivacy = function () {
  localPrivacy();
  const paragraphs = document.querySelectorAll('.bottom-grid .panel:first-child .muted');
  paragraphs[0].textContent = 'Conversations and uploaded text documents are stored in MongoDB and scoped to this browser’s private session cookie. Masking runs on the server before chat text is sent to model providers. Pattern detection is not comprehensive.';
  paragraphs[1].textContent = 'Your selected provider receives chat prompts. Comparison sends your question to each selected provider. Documents are searched locally after retrieval and are not sent to AI services. Optional voice input uses your browser’s speech service.';
  $('#clear-history').onclick = async () => {
    try { await api('conversations', { method: 'DELETE' }); history=[]; messages=[]; conversationId=null; localStorage.removeItem('prism-history'); paintRecent(); toast('Database conversation history cleared.'); }
    catch(error) { toast(error.message); }
  };
  const security = document.querySelector('.bottom-grid .panel:last-child');
  security.innerHTML = '<h3>Private browser workspace</h3><p class="muted">An HttpOnly session cookie isolates saved records. There is no cross-device account login yet. Clearing cookies loses access to this workspace. Sessions expire after 30 days.</p><p class="muted">AI use is limited to 30 chat or comparison requests per hour per session. Verification, encrypted application-level document storage, and OS isolation remain future work.</p>';
};
$('#new').onclick = () => { if(sending){toast('Wait for the current response before starting a new conversation.');return} conversationId=null; messages=[]; go('workspace'); if(page==='workspace')screenHome(); $('#prompt')?.focus(); };
$('#profile').onclick = () => modal('<h2>Private browser workspace</h2><p class="muted">Your workspace is identified by a private session cookie. Conversations and text documents persist in MongoDB for this session. Cross-device account login is not implemented.</p>');
$('#about').onclick = () => modal('<span class="badge">PRISMAI · CONNECTED WORKSPACE</span><h1>Intelligence, in perspective.</h1><p class="muted">Five server-side provider adapters, live chat and comparison, MongoDB conversation history and documents, CSV analytics, privacy masking, and CSS scene controls.</p><p class="muted">Provider access depends on valid credentials, available models, credits, and quotas. Evidence verification, generative 3D, immersive VR, and Linux provisioning remain future work.</p>');
async function connectBackend() {
  const status = document.querySelector('.status');
  status.textContent = '● Connecting backend…';
  document.getElementById('backend-notice')?.remove();
  try {
    const data = await api('providers');
    providerCatalog = data.providers;
    await api('session', { method:'POST', body:'{}' });
    await refreshHistory();
    docs = (await api('documents')).documents;
    backendReady=true;
    status.textContent='● MongoDB connected';
    status.style.color='#328c75';
  } catch {
    status.textContent=providerCatalog.length ? '● Database unavailable' : '● Backend unavailable';
    status.title=providerCatalog.length ? 'Provider integrations are configured, but the backend cannot connect to MongoDB. Chat and saved data are unavailable until the database connection is restored.' : 'This deployment cannot reach the configured backend.';
    const notice = document.createElement('div');
    notice.id = 'backend-notice';
    notice.className = 'notice';
    notice.style.margin = '16px 24px 0';
    notice.setAttribute('role', 'status');
    notice.textContent = 'The database is currently unreachable. Chat, model comparison, and saved documents are unavailable. You can still test CSV analytics and 3D scene controls. ';
    const retry = document.createElement('button');
    retry.textContent = 'Retry connection';
    retry.onclick = connectBackend;
    notice.appendChild(retry);
    document.querySelector('header').after(notice);
  }
  // Analytics is local and may already contain an uploaded file or in-flight insight.
  if(!['#analytics','#environments'].includes(location.hash))render();
}
document.querySelector('footer span:last-child').textContent = 'PrismAI · Connected AI workspace';
// Bind the live handlers immediately; do not leave sample handlers active while
// the asynchronous database connection is being checked.
render();
connectBackend();
