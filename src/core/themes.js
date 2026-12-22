export function registry(themes, preferred) {
  const byId = new Map(themes.map(theme => [theme.id,theme]));
  if (!themes.length || themes.length !== byId.size) throw new Error('主题缺失或编号重复');
  let active = byId.get(preferred) || themes[0];
  return {
    all: themes,
    get defaultId() {return active.id;},
    get canSwitch() {return themes.length > 1;},
    resolve(id) {return byId.get(id) || active;},
    setDefault(id) {
      if (!byId.has(id)) throw new Error('找不到这个主题');
      active=byId.get(id);
    }
  };
}
