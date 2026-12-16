import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Info,
  Pencil,
  Plus,
  Scale,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import Modal from '../components/Modal.jsx';
import { apiRequest } from '../lib/api.js';
import {
  EQUIVALENCE_GROUPS,
  MULTIPLIER_OPTIONS,
  formatPrettyQuantity,
  formatScaledHousehold,
  formatScaledWeight,
} from '../lib/equivalencesData.js';
import { getNutrientColor, getNutrientIcon } from '../lib/icons.js';

function normalizeText(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export default function EquivalencesPage({ showToast }) {
  const [search, setSearch] = useState('');
  const [selectedGroup, setSelectedGroup] = useState('all'); // 'all' | 'favorites' | group.key
  const [multiplier, setMultiplier] = useState(1);

  const [favorites, setFavorites] = useState([]);
  const [customItems, setCustomItems] = useState([]);
  const [loading, setLoading] = useState(true);

  // Add / Edit custom equivalence modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState({
    groupKey: 'proteinas',
    name: '',
    subgroup: 'Mi alimento',
    householdQty: '1',
    householdUnit: 'unidad',
    weightQty: '',
    weightUnit: 'g',
    note: '',
  });
  const [saving, setSaving] = useState(false);

  const loadUserData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/equivalences');
      setFavorites(data.favorites || []);
      setCustomItems(data.customItems || []);
    } catch (err) {
      showToast?.(err.message || 'No se pudieron cargar tus favoritos.');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadUserData();
  }, [loadUserData]);

  const favoriteSet = useMemo(() => new Set(favorites), [favorites]);

  async function handleToggleFavorite(itemKey) {
    // Optimistic UI toggle
    setFavorites((prev) =>
      prev.includes(itemKey) ? prev.filter((k) => k !== itemKey) : [itemKey, ...prev]
    );
    try {
      const res = await apiRequest('/equivalences/favorites/toggle', {
        method: 'POST',
        body: { itemKey },
      });
      setFavorites(res.favorites || []);
    } catch (err) {
      showToast?.(err.message || 'Error actualizando favorito.');
      await loadUserData();
    }
  }

  function openCreateModal() {
    setEditingItem(null);
    const defaultGroup =
      selectedGroup !== 'all' && selectedGroup !== 'favorites' ? selectedGroup : 'proteinas';
    setForm({
      groupKey: defaultGroup,
      name: '',
      subgroup: 'Mi alimento',
      householdQty: '1',
      householdUnit: 'unidad',
      weightQty: '',
      weightUnit: defaultGroup === 'hidratacion' ? 'ml' : 'g',
      note: '',
    });
    setModalOpen(true);
  }

  function openEditModal(item) {
    setEditingItem(item);
    setForm({
      groupKey: item.groupKey,
      name: item.name,
      subgroup: item.subgroup || 'Mi alimento',
      householdQty: String(item.householdQty),
      householdUnit: item.householdUnit,
      weightQty: item.weightQty ? String(item.weightQty) : '',
      weightUnit: item.weightUnit || 'g',
      note: item.note || '',
    });
    setModalOpen(true);
  }

  async function handleSaveCustom(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        groupKey: form.groupKey,
        name: form.name.trim(),
        subgroup: form.subgroup.trim() || 'Mi alimento',
        householdQty: Number(form.householdQty),
        householdUnit: form.householdUnit.trim(),
        weightQty: form.weightQty === '' ? 0 : Number(form.weightQty),
        weightUnit: form.weightUnit,
        note: form.note.trim(),
      };
      let res;
      if (editingItem) {
        res = await apiRequest(`/equivalences/custom/${editingItem.id}`, {
          method: 'PUT',
          body: payload,
        });
        showToast?.('Equivalencia actualizada');
      } else {
        res = await apiRequest('/equivalences/custom', {
          method: 'POST',
          body: payload,
        });
        showToast?.('Equivalencia guardada en tu base personal');
      }
      setFavorites(res.favorites || []);
      setCustomItems(res.customItems || []);
      setModalOpen(false);
    } catch (err) {
      showToast?.(err.message || 'No se pudo guardar.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteCustom(item) {
    if (!window.confirm(`¿Eliminar "${item.name}" de tus equivalencias personales?`)) return;
    try {
      const res = await apiRequest(`/equivalences/custom/${item.id}`, { method: 'DELETE' });
      setFavorites(res.favorites || []);
      setCustomItems(res.customItems || []);
      showToast?.(`"${item.name}" eliminada`);
    } catch (err) {
      showToast?.(err.message || 'No se pudo eliminar.');
    }
  }

  // Merge official items + user custom items per group, then filter by search & active chip
  const filteredGroups = useMemo(() => {
    const q = normalizeText(search.trim());

    return EQUIVALENCE_GROUPS.map((group) => {
      const official = group.items.map((it) => ({
        ...it,
        itemKey: `official:${it.key}`,
        groupKey: group.key,
        isCustom: false,
      }));
      const customForGroup = customItems.filter((c) => c.groupKey === group.key);
      // Put user custom items at top of their group so they're easy to find
      let combined = [...customForGroup, ...official];

      if (selectedGroup === 'favorites') {
        combined = combined.filter((it) => favoriteSet.has(it.itemKey));
      } else if (selectedGroup !== 'all' && selectedGroup !== group.key) {
        return null;
      }

      if (q) {
        const groupMatches = normalizeText(group.name).includes(q);
        combined = combined.filter(
          (it) =>
            groupMatches ||
            normalizeText(it.name).includes(q) ||
            normalizeText(it.subgroup).includes(q) ||
            normalizeText(it.note).includes(q) ||
            normalizeText(it.householdUnit).includes(q)
        );
      }

      if (combined.length === 0) return null;

      return { ...group, items: combined };
    }).filter(Boolean);
  }, [search, selectedGroup, customItems, favoriteSet]);

  return (
    <div className="section-stack">
      {/* Header + Search + Multiplier Card */}
      <section className="card">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
            marginBottom: 10,
          }}
        >
          <div>
            <h2 className="card-title" style={{ margin: 0 }}>
              <Scale size={18} style={{ color: 'var(--accent-strong)' }} />
              Equivalencias por porción
            </h2>
            <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', marginTop: 2 }}>
              Guía oficial INTA Chile / MINSAL + opciones deportivas
            </div>
          </div>

          <button type="button" className="btn btn-primary btn-sm" onClick={openCreateModal}>
            <Plus size={15} />
            Mi equivalencia
          </button>
        </div>

        <div className="section-stack" style={{ gap: 10 }}>
          {/* Instant Search */}
          <div className="search-input-wrap">
            <Search size={17} className="search-icon" />
            <input
              type="text"
              className="input"
              placeholder="Buscar alimento (ej. palta, huevo, arroz, whey, pollo...)"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => setSearch('')}
                aria-label="Limpiar búsqueda"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Live Portion Multiplier */}
          <div className="eq-multiplier-bar">
            <span style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--text-muted)' }}>
              Calcular para:
            </span>
            <div className="step-toggle" role="group" aria-label="Multiplicador de porciones">
              {MULTIPLIER_OPTIONS.map((m) => (
                <button
                  key={m}
                  type="button"
                  className={multiplier === m ? 'active' : ''}
                  onClick={() => setMultiplier(m)}
                >
                  ×{m}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Scrollable Group Filter Chips */}
      <div className="chips-scroll" role="tablist" aria-label="Filtrar por grupo nutricional">
        <button
          type="button"
          className={`filter-chip ${selectedGroup === 'all' ? 'active' : ''}`}
          onClick={() => setSelectedGroup('all')}
        >
          Todos
        </button>

        <button
          type="button"
          className={`filter-chip ${selectedGroup === 'favorites' ? 'active' : ''}`}
          onClick={() => setSelectedGroup('favorites')}
        >
          <Star size={14} fill={selectedGroup === 'favorites' ? 'currentColor' : 'none'} />
          Favoritos ({favorites.length})
        </button>

        {EQUIVALENCE_GROUPS.map((g) => {
          const Icon = getNutrientIcon(g.icon);
          return (
            <button
              key={g.key}
              type="button"
              className={`filter-chip ${selectedGroup === g.key ? 'active' : ''}`}
              onClick={() => setSelectedGroup(g.key)}
            >
              <Icon size={14} />
              {g.name}
            </button>
          );
        })}
      </div>

      {/* Group Tables */}
      {loading && favorites.length === 0 && customItems.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)', fontWeight: 800 }}>
          Cargando equivalencias...
        </div>
      ) : filteredGroups.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 28 }}>
          <div style={{ fontWeight: 900, fontSize: '0.96rem', marginBottom: 6 }}>
            {selectedGroup === 'favorites'
              ? 'Aún no tienes alimentos favoritos'
              : 'No se encontraron alimentos'}
          </div>
          <p style={{ margin: '0 0 12px', fontSize: '0.82rem', color: 'var(--text-muted)', fontWeight: 700 }}>
            {selectedGroup === 'favorites'
              ? 'Toca la estrella ★ en cualquier alimento de la tabla para tenerlo siempre a mano.'
              : 'Prueba con otro término o agrega tu propia equivalencia personalizada.'}
          </p>
          {selectedGroup === 'favorites' ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setSelectedGroup('all')}
            >
              Ver todos los grupos
            </button>
          ) : (
            <button type="button" className="btn btn-primary btn-sm" onClick={openCreateModal}>
              <Plus size={15} />
              Agregar &ldquo;{search || 'nuevo alimento'}&rdquo;
            </button>
          )}
        </div>
      ) : (
        filteredGroups.map((group) => {
          const Icon = getNutrientIcon(group.icon);
          const colorObj = getNutrientColor(group.color);
          const scaledKcal = Math.round(group.perPortion.kcal * multiplier);
          const scaledP = Math.round(group.perPortion.protein * multiplier * 10) / 10;
          const scaledC = Math.round(group.perPortion.carbs * multiplier * 10) / 10;
          const scaledF = Math.round(group.perPortion.fat * multiplier * 10) / 10;

          return (
            <section key={group.key} className="card">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  marginBottom: 10,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <div
                    className="nutrient-icon-box"
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 13,
                      backgroundColor: colorObj.soft,
                      color: colorObj.hex,
                    }}
                  >
                    <Icon size={20} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <h3 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 900 }}>{group.name}</h3>
                    <div style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                      {group.source}
                    </div>
                  </div>
                </div>

                <span className="badge badge-accent">
                  {formatPrettyQuantity(multiplier)} {multiplier === 1 ? 'porción' : 'porciones'}
                </span>
              </div>

              {/* Group Macro Summary Strip */}
              {group.perPortion.kcal > 0 && (
                <div className="eq-macro-strip">
                  <span className="badge" style={{ background: colorObj.soft, color: colorObj.hex }}>
                    ≈ {scaledKcal} kcal
                  </span>
                  <span className="badge" style={{ background: 'var(--bg-subtle)', color: 'var(--text)' }}>
                    Prot: {scaledP}g
                  </span>
                  <span className="badge" style={{ background: 'var(--bg-subtle)', color: 'var(--text)' }}>
                    Carb: {scaledC}g
                  </span>
                  <span className="badge" style={{ background: 'var(--bg-subtle)', color: 'var(--text)' }}>
                    Grasa: {scaledF}g
                  </span>
                </div>
              )}

              {group.tip && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 6,
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    color: 'var(--text-muted)',
                    marginBottom: 10,
                    lineHeight: 1.35,
                  }}
                >
                  <Info size={14} style={{ flexShrink: 0, marginTop: 1, color: colorObj.hex }} />
                  <span>{group.tip}</span>
                </div>
              )}

              {/* Equivalence Table */}
              <div className="eq-table-wrap">
                <table className="eq-table">
                  <thead>
                    <tr>
                      <th>Alimento</th>
                      <th>Medida casera</th>
                      <th style={{ textAlign: 'right' }}>Peso</th>
                      <th style={{ width: 34 }} aria-label="Acciones" />
                    </tr>
                  </thead>
                  <tbody>
                    {group.items.map((item) => {
                      const isFav = favoriteSet.has(item.itemKey);
                      return (
                        <tr key={item.itemKey}>
                          <td>
                            <div className="eq-food-name">{item.name}</div>
                            <div className="eq-food-meta">
                              <span
                                className="eq-sub-pill"
                                style={
                                  item.isCustom
                                    ? { background: 'var(--accent-soft)', color: 'var(--accent-strong)' }
                                    : item.subgroup === 'Libre consumo'
                                    ? { background: 'var(--success-soft)', color: 'var(--success)' }
                                    : undefined
                                }
                              >
                                {item.subgroup}
                              </span>
                              {item.note && <span>{item.note}</span>}
                            </div>
                          </td>
                          <td style={{ fontWeight: 700 }}>
                            {formatScaledHousehold(item.householdQty, item.householdUnit, multiplier)}
                          </td>
                          <td className="eq-weight-cell">
                            {formatScaledWeight(item.weightQty, item.weightUnit, multiplier)}
                          </td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 2 }}>
                              <button
                                type="button"
                                className={`eq-fav-btn ${isFav ? 'is-fav' : ''}`}
                                onClick={() => handleToggleFavorite(item.itemKey)}
                                title={isFav ? 'Quitar de favoritos' : 'Marcar favorito'}
                                aria-label={isFav ? 'Quitar de favoritos' : 'Marcar favorito'}
                              >
                                <Star size={15} fill={isFav ? 'currentColor' : 'none'} />
                              </button>
                              {item.isCustom && (
                                <>
                                  <button
                                    type="button"
                                    className="eq-fav-btn"
                                    onClick={() => openEditModal(item)}
                                    title="Editar"
                                    aria-label={`Editar ${item.name}`}
                                  >
                                    <Pencil size={14} />
                                  </button>
                                  <button
                                    type="button"
                                    className="eq-fav-btn"
                                    style={{ color: 'var(--danger)' }}
                                    onClick={() => handleDeleteCustom(item)}
                                    title="Eliminar"
                                    aria-label={`Eliminar ${item.name}`}
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })
      )}

      {/* Modal: Create / Edit Custom Equivalence */}
      <Modal
        open={modalOpen}
        title={editingItem ? 'Editar mi equivalencia' : 'Agregar mi equivalencia (1 porción)'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSaveCustom} className="section-stack">
          <div className="field">
            <label htmlFor="eq-group">Grupo nutricional</label>
            <select
              id="eq-group"
              className="select"
              value={form.groupKey}
              onChange={(e) => setForm((f) => ({ ...f, groupKey: e.target.value }))}
            >
              {EQUIVALENCE_GROUPS.map((g) => (
                <option key={g.key} value={g.key}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="eq-name">Nombre del alimento o producto</label>
            <input
              id="eq-name"
              type="text"
              className="input"
              placeholder="Ej. Mi proteína Whey ISO, Pan molde integral marca X..."
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              required
              maxLength={60}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: 10 }}>
            <div className="field">
              <label htmlFor="eq-hqty">Cantidad (1 porc.)</label>
              <input
                id="eq-hqty"
                type="number"
                step="0.25"
                min="0.25"
                max="1000"
                className="input"
                value={form.householdQty}
                onChange={(e) => setForm((f) => ({ ...f, householdQty: e.target.value }))}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="eq-hunit">Medida casera</label>
              <input
                id="eq-hunit"
                type="text"
                className="input"
                placeholder="Ej. scoop, rebanadas, taza, pote"
                value={form.householdUnit}
                onChange={(e) => setForm((f) => ({ ...f, householdUnit: e.target.value }))}
                required
                maxLength={40}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 10 }}>
            <div className="field">
              <label htmlFor="eq-wqty">Peso o volumen (opcional)</label>
              <input
                id="eq-wqty"
                type="number"
                step="1"
                min="0"
                max="5000"
                className="input"
                placeholder="Ej. 30"
                value={form.weightQty}
                onChange={(e) => setForm((f) => ({ ...f, weightQty: e.target.value }))}
              />
            </div>

            <div className="field">
              <label htmlFor="eq-wunit">Unidad</label>
              <select
                id="eq-wunit"
                className="select"
                value={form.weightUnit}
                onChange={(e) => setForm((f) => ({ ...f, weightUnit: e.target.value }))}
              >
                <option value="g">g (gramos)</option>
                <option value="ml">ml (mililitros)</option>
                <option value="ud">ud (unidades)</option>
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="eq-note">Nota opcional</label>
            <input
              id="eq-note"
              type="text"
              className="input"
              placeholder="Ej. 24g de proteína por scoop, sin azúcar..."
              value={form.note}
              onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
              maxLength={140}
            />
          </div>

          <button type="submit" className="btn btn-primary btn-full" disabled={saving}>
            {saving ? 'Guardando...' : editingItem ? 'Guardar cambios' : 'Guardar equivalencia'}
          </button>
        </form>
      </Modal>
    </div>
  );
}
