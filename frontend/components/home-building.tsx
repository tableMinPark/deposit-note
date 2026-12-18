/** 첫 화면 그림. 실제 건물이 아니라 만든 예시다 */
const FLOORS: [string, number][][] = [[['501', 100]], [['401', 100], ['402', 32], ['403', 68], ['404', 100]], [['301', 24], ['302', 59], ['303', 46], ['304', 82]], [['201', 100], ['202', 35], ['203', 100], ['204', 70]], [['101', 30], ['102', 92], ['103', 76], ['104', 100]]];
export const HomeBuilding = () => (
  <div className="bld" aria-hidden="true">{FLOORS.map((f, i) => <div key={i} className={`fl ${i ? '' : 'narrow'}`}>{f.map(([u, p]) => <div key={u} className={`unit ${u === '302' ? 'on' : ''}`}><span><i style={{ height: `${p}%` }} /></span><b>{u}</b></div>)}</div>)}<div className="ft" /><div className="gd" /></div>
);
