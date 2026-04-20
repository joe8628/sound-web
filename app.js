const panel = document.getElementById('panel');
const panelName = document.getElementById('panel-name');
const panelType = document.getElementById('panel-type');
const panelDesc = document.getElementById('panel-description');
const panelLinks = document.getElementById('panel-links');
const panelClose = document.getElementById('panel-close');

let selectedNode = null;

const nodeRadius = d => d.type === 'genre' ? 28 : d.type === 'subgenre' ? 18 : 11;

fetch('data.json')
  .then(r => r.json())
  .then(({ nodes, edges }) => {
    const width = window.innerWidth;
    const height = window.innerHeight;

    const svg = d3.select('#graph')
      .attr('viewBox', `0 0 ${width} ${height}`);

    const container = svg.append('g');

    svg.call(
      d3.zoom()
        .scaleExtent([0.3, 3])
        .on('zoom', e => container.attr('transform', e.transform))
    );

    const nodeMap = new Map(nodes.map(n => [n.id, n]));

    const simulation = d3.forceSimulation(nodes)
      .force('link', d3.forceLink(edges).id(d => d.id).distance(d => {
        const src = typeof d.source === 'object' ? d.source : nodeMap.get(d.source);
        const tgt = typeof d.target === 'object' ? d.target : nodeMap.get(d.target);
        if (src?.type === 'genre'    && tgt?.type === 'genre')    return 220;
        if (src?.type === 'genre'    && tgt?.type === 'subgenre') return 110;
        if (src?.type === 'subgenre' && tgt?.type === 'genre')    return 110;
        if (src?.type === 'subgenre' && tgt?.type === 'subgenre') return 85;
        return 60;
      }).strength(0.55))
      .force('charge', d3.forceManyBody().strength(d => {
        if (d.type === 'genre')    return -900;
        if (d.type === 'subgenre') return -280;
        return -120;
      }))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collide', d3.forceCollide().radius(d => nodeRadius(d) + 16))
      .alphaDecay(0.025);

    const link = container.append('g')
      .selectAll('line')
      .data(edges)
      .join('line')
      .attr('class', 'link');

    const node = container.append('g')
      .selectAll('g')
      .data(nodes)
      .join('g')
      .attr('class', d => `node ${d.type}`)
      .call(
        d3.drag()
          .on('start', (e, d) => { if (!e.active) simulation.alphaTarget(0.3).restart(); d.fx = d.x; d.fy = d.y; })
          .on('drag',  (e, d) => { d.fx = e.x; d.fy = e.y; })
          .on('end',   (e, d) => { if (!e.active) simulation.alphaTarget(0); d.fx = null; d.fy = null; })
      );

    node.append('circle').attr('r', d => nodeRadius(d));
    node.append('text').text(d => d.label);

    node.on('click', (e, d) => {
      e.stopPropagation();
      openPanel(d);
      highlightNode(d);
    });

    node.on('mouseenter', (e, d) => { if (!selectedNode) highlightNode(d); })
        .on('mouseleave', () => { if (!selectedNode) clearHighlight(); });

    svg.on('click', () => { closePanel(); clearHighlight(); });

    simulation.on('tick', () => {
      link
        .attr('x1', d => d.source.x).attr('y1', d => d.source.y)
        .attr('x2', d => d.target.x).attr('y2', d => d.target.y);
      node.attr('transform', d => `translate(${d.x},${d.y})`);
    });

    // ── Panel ──────────────────────────────────────────────────
    function openPanel(d) {
      selectedNode = d;
      panelName.textContent = d.label;
      panelType.textContent = d.type;
      panelType.className = d.type;
      panelDesc.textContent = d.description;
      panelLinks.innerHTML = (d.links || [])
        .map(l => `<a href="${l.url}" target="_blank" rel="noopener">${l.label}</a>`)
        .join('');
      panel.classList.add('open');
    }

    function closePanel() {
      selectedNode = null;
      panel.classList.remove('open');
    }

    panelClose.addEventListener('click', e => { e.stopPropagation(); closePanel(); clearHighlight(); });

    // ── Highlight ──────────────────────────────────────────────
    function highlightNode(d) {
      const connectedIds = new Set([d.id]);
      edges.forEach(e => {
        const sid = typeof e.source === 'object' ? e.source.id : e.source;
        const tid = typeof e.target === 'object' ? e.target.id : e.target;
        if (sid === d.id) connectedIds.add(tid);
        if (tid === d.id) connectedIds.add(sid);
      });

      node.classed('dimmed', n => !connectedIds.has(n.id))
          .classed('highlighted', n => connectedIds.has(n.id) && n.id !== d.id)
          .classed('selected', n => n.id === d.id);

      link.classed('dimmed', e => {
        const sid = typeof e.source === 'object' ? e.source.id : e.source;
        const tid = typeof e.target === 'object' ? e.target.id : e.target;
        return sid !== d.id && tid !== d.id;
      });
    }

    function clearHighlight() {
      node.classed('dimmed', false).classed('highlighted', false).classed('selected', false);
      link.classed('dimmed', false);
    }

    window.addEventListener('resize', () => {
      const w = window.innerWidth, h = window.innerHeight;
      svg.attr('viewBox', `0 0 ${w} ${h}`);
      simulation.force('center', d3.forceCenter(w / 2, h / 2)).alpha(0.3).restart();
    });
  });
