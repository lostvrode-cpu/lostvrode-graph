// ====== GIFT GRAPH — D3.js FORCE-DIRECTED ======

function initGraph(data) {
    const container = document.getElementById("graph-container");
    const width = container.clientWidth;
    const height = container.clientHeight;

    // Очистка
    d3.select("#graph-container").selectAll("*").remove();

    const svg = d3.select("#graph-container")
        .append("svg")
        .attr("viewBox", [0, 0, width, height]);

    // Группа для зума
    const g = svg.append("g");

    // Зум
    const zoom = d3.zoom()
        .scaleExtent([0.1, 4])
        .on("zoom", (event) => g.attr("transform", event.transform));

    svg.call(zoom);

    // Подготовка данных
    const nodes = data.nodes.map(d => ({...d}));
    const links = data.links.map(d => ({...d}));

    // Симуляция
    const simulation = d3.forceSimulation(nodes)
        .force("link", d3.forceLink(links).id(d => d.id).distance(120))
        .force("charge", d3.forceManyBody().strength(-400))
        .force("center", d3.forceCenter(width / 2, height / 2))
        .force("collision", d3.forceCollide().radius(d => (d.size || 20) + 10));

    // Линии
    const link = g.append("g")
        .attr("stroke-opacity", 0.6)
        .selectAll("line")
        .data(links)
        .join("line")
        .attr("stroke", d => d.mutual ? "#3fb950" : "#8b949e")
        .attr("stroke-width", d => Math.sqrt(d.value || 1) * 1.5)
        .attr("stroke-dasharray", d => d.mutual ? null : "5,5");

    // Стрелки для односторонних
    svg.append("defs").selectAll("marker")
        .data(["arrow"])
        .join("marker")
        .attr("id", d => d)
        .attr("viewBox", "0 -5 10 10")
        .attr("refX", 25)
        .attr("refY", 0)
        .attr("markerWidth", 6)
        .attr("markerHeight", 6)
        .attr("orient", "auto")
        .append("path")
        .attr("fill", "#8b949e")
        .attr("d", "M0,-5L10,0L0,5");

    link.filter(d => !d.mutual)
        .attr("marker-end", "url(#arrow)");

    // Узлы
    const node = g.append("g")
        .selectAll("g")
        .data(nodes)
        .join("g")
        .attr("cursor", "pointer")
        .call(d3.drag()
            .on("start", dragstarted)
            .on("drag", dragged)
            .on("end", dragended));

    // Круги узлов
    node.append("circle")
        .attr("r", d => d.size || 20)
        .attr("fill", d => {
            if (d.type === "me") return "#58a6ff";
            if (d.type === "gift") return "#a371f7";
            return "#3fb950";
        })
        .attr("stroke", d => {
            if (d.type === "me") return "#79c0ff";
            if (d.type === "gift") return "#bc8cff";
            return "#56d364";
        })
        .attr("stroke-width", 2)
        .attr("class", "node-circle");

    // Подписи
    node.append("text")
        .text(d => d.label)
        .attr("x", d => (d.size || 20) + 5)
        .attr("y", 4)
        .attr("fill", "#c9d1d9")
        .attr("font-size", "11px")
        .attr("font-weight", "500")
        .style("pointer-events", "none");

    // Tooltip
    const tooltip = d3.select("body").append("div")
        .attr("class", "tooltip");

    node.on("mouseover", (event, d) => {
        tooltip.html(`
            <div class="name">${d.name || d.label}</div>
            <div class="meta">ID: ${d.id}</div>
            ${d.sent ? `<div class="meta">Отправлено: ${d.sent}</div>` : ""}
            ${d.received ? `<div class="meta">Получено: ${d.received}</div>` : ""}
            ${d.gift_count ? `<div class="meta">Подарков: ${d.gift_count}</div>` : ""}
        `)
        .style("left", (event.pageX + 10) + "px")
        .style("top", (event.pageY - 10) + "px")
        .classed("visible", true);
    })
    .on("mousemove", (event) => {
        tooltip
            .style("left", (event.pageX + 10) + "px")
            .style("top", (event.pageY - 10) + "px");
    })
    .on("mouseout", () => {
        tooltip.classed("visible", false);
    })
    .on("click", (event, d) => {
        if (d.type !== "gift" && d.id) {
            window.location.href = `user.html?id=${d.id}`;
        }
    });

    // Обновление позиций
    simulation.on("tick", () => {
        link
            .attr("x1", d => d.source.x)
            .attr("y1", d => d.source.y)
            .attr("x2", d => d.target.x)
            .attr("y2", d => d.target.y);

        node.attr("transform", d => `translate(${d.x},${d.y})`);
    });

    // Drag functions
    function dragstarted(event, d) {
        if (!event.active) simulation.alphaTarget(0.3).restart();
        d.fx = d.x;
        d.fy = d.y;
    }

    function dragged(event, d) {
        d.fx = event.x;
        d.fy = event.y;
    }

    function dragended(event, d) {
        if (!event.active) simulation.alphaTarget(0);
        d.fx = null;
        d.fy = null;
    }

    // Reset zoom
    window.resetZoom = () => {
        svg.transition().duration(750).call(zoom.transform, d3.zoomIdentity);
    };
}

// Фильтры
function filterGraph(data, filter) {
    let filtered = {...data};
    if (filter === "mutual") {
        filtered.links = data.links.filter(l => l.mutual);
    } else if (filter === "oneway") {
        filtered.links = data.links.filter(l => !l.mutual);
    }
    // Пересобираем узлы
    const linkIds = new Set();
    filtered.links.forEach(l => {
        linkIds.add(typeof l.source === "object" ? l.source.id : l.source);
        linkIds.add(typeof l.target === "object" ? l.target.id : l.target);
    });
    filtered.nodes = data.nodes.filter(n => linkIds.has(n.id) || n.type === "me");
    initGraph(filtered);
}

// Поиск
function searchNode(query) {
    const nodes = d3.selectAll(".node-circle");
    nodes.attr("opacity", 1);
    if (!query) return;
    const lower = query.toLowerCase();
    nodes.each(function(d) {
        const match = (d.label && d.label.toLowerCase().includes(lower)) ||
                      (d.name && d.name.toLowerCase().includes(lower)) ||
                      String(d.id).includes(lower);
        d3.select(this).attr("opacity", match ? 1 : 0.2);
    });
}
