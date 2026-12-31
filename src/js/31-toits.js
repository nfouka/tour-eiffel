// Formes de toit partagées : comble brisé (« comble ») et fronton triangulaire (« fronton »).
{
  const roof = new THREE.CylinderGeometry(0.5, Math.SQRT1_2, 1, 4, 1).toNonIndexed();
  roof.rotateY(Math.PI / 4); roof.computeVertexNormals();
  regGeo('comble', roof);
  const shape = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1)]);
  const pediment = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false });
  pediment.translate(0, 0, -0.5);
  regGeo('fronton', pediment);
}
