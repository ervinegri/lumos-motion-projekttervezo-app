/* A portál ablakában (iframe) már az első rajzolás előtt beágyazott mód: a nyitókép (logó + csík) ott soha ne villanjon fel (Ervin, 2026-12-15). */
if(window!==window.top)document.documentElement.classList.add('emb');
