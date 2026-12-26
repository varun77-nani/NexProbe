import { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { apiErrorMessage } from '../services/api.js';
import { createEnvironment, deleteEnvironment, listEnvironments, updateEnvironment } from '../services/platformService.js';

const names = ['development', 'testing', 'production'];
const blankVariable = () => ({ key: '', value: '', secret: false });
const environmentId = (environment) => environment._id || environment.id;

function environmentList(data) {
  return Array.isArray(data) ? data : data?.environments || [];
}

function variablesFor(data) {
  if (Array.isArray(data)) return data.map((variable) => ({ key: variable.key || '', value: variable.value ?? '', secret: Boolean(variable.secret) }));
  return Object.entries(data || {}).map(([key, variable]) => typeof variable === 'object' && variable !== null
    ? { key, value: variable.value ?? '', secret: Boolean(variable.secret) }
    : { key, value: variable ?? '', secret: false });
}

export default function EnvironmentsPage() {
  const [environments, setEnvironments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState(names[0]);
  const [customName, setCustomName] = useState(false);
  const [variables, setVariables] = useState([blankVariable()]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    listEnvironments({ signal: controller.signal })
      .then((data) => setEnvironments(environmentList(data)))
      .catch((failure) => { if (!controller.signal.aborted) setError(apiErrorMessage(failure)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  function open(environment = null) {
    setEditing(environment || {});
    setName(environment?.name || names.find((option) => !environments.some((item) => item.name === option)) || names[0]);
    setCustomName(Boolean(environment?.name && !names.includes(environment.name)));
    const values = variablesFor(environment?.variables);
    setVariables(values.length ? values : [blankVariable()]);
    setError('');
    setMessage('');
  }

  function changeVariable(index, field, value) {
    setVariables((items) => items.map((item, position) => position === index ? { ...item, [field]: value } : item));
  }

  async function save(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    if (!name.trim()) { setError('Enter an environment name.'); return; }
    if (environments.some((environment) => environment.name === name.trim() && environmentId(environment) !== environmentId(editing))) {
      setError('An environment with this name already exists.'); return;
    }
    const keys = new Set();
    for (const variable of variables) {
      const key = variable.key.trim();
      if (!key) {
        if (variable.value || variable.secret) { setError('Enter a key for each variable with a value or secret flag.'); return; }
        continue;
      }
      if (keys.has(key)) { setError(`Duplicate variable key: ${key}.`); return; }
      keys.add(key);
    }
    const data = { name: name.trim(), variables: variables.filter((variable) => variable.key.trim()).map((variable) => ({ key: variable.key.trim(), value: variable.value, secret: variable.secret })) };
    setBusy(true);
    try {
      const result = editing && environmentId(editing) ? await updateEnvironment(environmentId(editing), data) : await createEnvironment(data);
      const saved = result?.environment || result || { ...data, ...editing };
      setEnvironments((items) => editing && environmentId(editing) ? items.map((item) => environmentId(item) === environmentId(editing) ? saved : item) : [saved, ...items]);
      setEditing(null);
      setMessage('Environment saved.');
    } catch (failure) { setError(apiErrorMessage(failure)); }
    finally { setBusy(false); }
  }

  async function remove(environment) {
    if (!window.confirm(`Delete "${environment.name}"?`)) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await deleteEnvironment(environmentId(environment));
      setEnvironments((items) => items.filter((item) => environmentId(item) !== environmentId(environment)));
      if (editing && environmentId(editing) === environmentId(environment)) setEditing(null);
      setMessage('Environment deleted.');
    } catch (failure) { setError(apiErrorMessage(failure)); }
    finally { setBusy(false); }
  }

  return <div className="page environments-page">
    <div className="page-title"><div><span className="section-eyebrow">CONFIGURE YOUR WORKSPACE</span><h1>Environments</h1><p className="page-subtitle">Manage variables for each stage of your API workflow.</p></div><button className="btn primary" onClick={() => open()} disabled={busy}><Plus size={16} />New environment</button></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    {loading ? <p role="status">Loading environments...</p> : !environments.length ? <div className="empty-state"><h3>No environments yet</h3><p>Create an environment to manage its variables.</p><button className="btn primary" onClick={() => open()}>Create environment</button></div> : <div className="collections-grid">
      {environments.map((environment) => <article className="feature-card environment-card" key={environmentId(environment) || environment.name}>
        <div className="collection-heading"><h3>{environment.name}</h3><div><button className="btn" aria-label={`Edit ${environment.name}`} onClick={() => open(environment)} disabled={busy}><Pencil size={16} /></button><button className="btn" aria-label={`Delete ${environment.name}`} onClick={() => remove(environment)} disabled={busy}><Trash2 size={16} /></button></div></div>
        <p>{variablesFor(environment.variables).length} variable(s)</p>
        {variablesFor(environment.variables).map((variable, index) => <p key={`${variable.key}-${index}`}><code>{variable.key}</code>: {variable.secret ? '••••••' : variable.value}</p>)}
      </article>)}
    </div>}

    {editing && <div className="modal-overlay"><form className="modal-dialog" style={{ width: 'min(100%, 650px)', maxHeight: '90vh', overflow: 'auto' }} onSubmit={save}>
      <h3>{environmentId(editing) ? 'Edit environment' : 'New environment'}</h3>
      <div className="form-field"><label htmlFor="environment-name">Name</label><select id="environment-name" value={customName ? '' : name} onChange={(event) => { setCustomName(!event.target.value); setName(event.target.value); }} required={!customName}>
        {names.map((option) => <option key={option} value={option}>{option}</option>)}
        <option value="">Custom name...</option>
      </select>{customName && <input aria-label="Custom environment name" placeholder="Enter a name" value={name} onChange={(event) => setName(event.target.value)} maxLength={100} required />}</div>
      <h3>Variables</h3>
      <p>Secret values are hidden in the environment list.</p>
      {variables.map((variable, index) => <div key={index} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'end', gap: '8px', marginTop: '10px' }}>
        <div className="form-field" style={{ flex: '1 1 140px', margin: 0 }}><label htmlFor={`variable-key-${index}`}>Key</label><input id={`variable-key-${index}`} value={variable.key} placeholder="API_URL" onChange={(event) => changeVariable(index, 'key', event.target.value)} /></div>
        <div className="form-field" style={{ flex: '1 1 140px', margin: 0 }}><label htmlFor={`variable-value-${index}`}>Value</label><input id={`variable-value-${index}`} type={variable.secret ? 'password' : 'text'} autoComplete={variable.secret ? 'new-password' : 'off'} value={variable.value} onChange={(event) => changeVariable(index, 'value', event.target.value)} /></div>
        <label style={{ display: 'flex', gap: '4px', alignItems: 'center', minHeight: '38px' }}><input type="checkbox" checked={variable.secret} onChange={(event) => changeVariable(index, 'secret', event.target.checked)} />Secret</label>
        <button type="button" className="btn" aria-label={`Remove variable ${index + 1}`} onClick={() => setVariables((items) => items.filter((_, position) => position !== index))}><Trash2 size={16} /></button>
      </div>)}
      <button type="button" className="btn" style={{ marginTop: '10px' }} onClick={() => setVariables((items) => [...items, blankVariable()])}><Plus size={16} />Add variable</button>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="modal-actions"><button type="button" className="btn" onClick={() => setEditing(null)} disabled={busy}>Cancel</button><button className="btn primary" disabled={busy}>{busy ? 'Saving...' : 'Save environment'}</button></div>
    </form></div>}
  </div>;
}
