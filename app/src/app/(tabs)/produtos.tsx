import { useState } from 'react';
import { View } from 'react-native';
import { Body, Btn, Field, Header, MoneyField, Panel, Sheet, T, Tap } from '../../components/ui';
import { formatMoney, type Product } from '../../lib/domain';
import { newId, useData, write } from '../../lib/store';
import { color } from '../../lib/theme';
import { showToast } from '../../lib/ui-store';

function ProductForm({ product, isNew, onClose }: { product: Product; isNew: boolean; onClose: () => void }) {
  const [name, setName] = useState(product.name);
  const [priceCents, setPrice] = useState(product.priceCents);
  return (
    <>
      <Field label="Nome" autoCapitalize="characters" value={name} onChangeText={setName} autoFocus={isNew} />
      <MoneyField label="Preço de uma unidade" cents={priceCents} onChange={setPrice} />
      <T v="small" c={color.muted}>Os cartões já salvos continuam com o preço antigo.</T>
      <Btn
        title="Salvar produto" disabled={!name.trim()}
        onPress={() => { write({ kind: 'product', data: { ...product, name: name.trim().toUpperCase(), priceCents } }); onClose(); }}
      />
      {!isNew && (
        <Btn
          title="Tirar da lista" tone="plain"
          onPress={() => {
            write({ kind: 'product', data: product, deleted: true });
            showToast(`${product.name} saiu da lista.`, () => write({ kind: 'product', data: product }));
            onClose();
          }}
        />
      )}
    </>
  );
}

export default function Produtos() {
  const { products } = useData();
  const [editing, setEditing] = useState<Product | null>(null);
  const isNew = !!editing && !products.some((p) => p.id === editing.id);
  const close = () => setEditing(null);
  return (
    <View style={{ flex: 1 }}>
      <Header mascot title="Produtos e preços" subtitle="Toque para mudar" />
      <Body>
        <Panel style={{ gap: 0, paddingVertical: 6 }}>
          {products.map((p) => (
            <Tap key={p.id} label={`Editar ${p.name}`} onPress={() => setEditing(p)} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 54 }}>
              <T style={{ flex: 1 }}>{p.name}</T>
              <T v="strong">{formatMoney(p.priceCents)}</T>
            </Tap>
          ))}
        </Panel>
        <Btn
          title="Novo produto" icon="add" tone="plain"
          onPress={() => setEditing({ id: newId(), name: '', priceCents: 0, order: Math.max(0, ...products.map((p) => p.order)) + 1 })}
        />
      </Body>
      <Sheet open={!!editing} onClose={close} title={isNew ? 'Novo produto' : 'Editar produto'}>
        {editing && <ProductForm product={editing} isNew={isNew} onClose={close} />}
      </Sheet>
    </View>
  );
}
