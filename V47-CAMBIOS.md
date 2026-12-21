# Ruta Cliente v47

## Protección contra clientes repetidos

- Antes de cada alta se consulta Supabase por nombre y teléfono.
- Coincidir exactamente en nombre, teléfono o ambos bloquea la subida.
- Los duplicados detectados en envíos inmediatos o en la cola del menú rápido se retiran de la cola sin insertarlos otra vez.
- Un emergente agrupa los nombres rechazados e indica si coincidió el nombre, el teléfono o ambos.
- Los conflictos de unicidad devueltos por Supabase ya no se consideran éxitos silenciosos.
