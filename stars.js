const starField = document.querySelector(".stars");
const stars = [];
const constellationLines = [];

function calculateParameters() {
  const screenArea = window.innerWidth * window.innerHeight;
  const baseArea = 1920 * 1080;

  const totalStars = Math.max(
    150,
    Math.min(600, Math.floor((screenArea / baseArea) * 300))
  );

  const diagonal = Math.sqrt(window.innerWidth ** 2 + window.innerHeight ** 2);
  const maxDistance = Math.min(150, diagonal * 0.1);

  return { totalStars, maxDistance };
}

let { totalStars, maxDistance } = calculateParameters();

function generateStars() {
  if (starField) {
    starField.innerHTML = "";
    stars.length = 0;
  }

  const params = calculateParameters();
  totalStars = params.totalStars;
  maxDistance = params.maxDistance;

  if (starField && totalStars > 0) {
    const fragment = document.createDocumentFragment();

    for (let i = 0; i < totalStars; i++) {
      const star = document.createElement("span");
      star.className = "star";

      const x = Math.random() * 100;
      const y = Math.random() * 100;
      const size = 0.8 + Math.random() * 2;

      star.style.setProperty("--x", `${x}%`);
      star.style.setProperty("--y", `${y}%`);
      star.style.setProperty("--size", `${size}px`);
      star.style.setProperty("--delay", `${Math.random() * 4}s`);

      stars.push({
        element: star,
        x: x,
        y: y,
        pixelX: 0,
        pixelY: 0,
      });

      fragment.appendChild(star);
    }

    starField.appendChild(fragment);

    setTimeout(() => {
      stars.forEach((star) => {
        const rect = star.element.getBoundingClientRect();
        star.pixelX = rect.left + rect.width / 2;
        star.pixelY = rect.top + rect.height / 2;
      });
    }, 100);
  }
}

generateStars();

let mouseX = 0;
let mouseY = 0;

document.addEventListener("mousemove", (e) => {
  mouseX = e.clientX;
  mouseY = e.clientY;
  updateConstellations();
});

document.addEventListener("mouseout", () => {
  constellationLines.forEach((line) => {
    if (line.parentNode) {
      line.parentNode.removeChild(line);
    }
  });
  constellationLines.length = 0;
});

function updateConstellations() {
  constellationLines.forEach((line) => {
    if (line.parentNode) {
      line.parentNode.removeChild(line);
    }
  });
  constellationLines.length = 0;

  const starsWithDistance = stars
    .map((star) => {
      const distance = Math.sqrt(
        Math.pow(mouseX - star.pixelX, 2) + Math.pow(mouseY - star.pixelY, 2)
      );
      return { ...star, distanceToMouse: distance };
    })
    .filter((star) => star.distanceToMouse < maxDistance)
    .sort((a, b) => a.distanceToMouse - b.distanceToMouse);

  if (starsWithDistance.length < 3) return;

  const constellationSize = Math.min(
    3 + Math.floor(Math.random() * 6),
    starsWithDistance.length
  );
  const constellationStars = starsWithDistance.slice(0, constellationSize);

  const connections = [];
  const connected = new Set();
  const maxConnectionsPerStar = Math.min(
    constellationSize - 1,
    constellationSize <= 4 ? 3 : 5
  );
  const starConnections = new Map();

  constellationStars.forEach((_, index) => {
    starConnections.set(index, 0);
  });

  const possibleConnections = [];
  for (let i = 0; i < constellationStars.length; i++) {
    for (let j = i + 1; j < constellationStars.length; j++) {
      const star1 = constellationStars[i];
      const star2 = constellationStars[j];

      const distance = Math.sqrt(
        Math.pow(star2.pixelX - star1.pixelX, 2) +
          Math.pow(star2.pixelY - star1.pixelY, 2)
      );

      possibleConnections.push({
        indices: [i, j],
        stars: [star1, star2],
        distance: distance,
      });
    }
  }

  possibleConnections.sort((a, b) => a.distance - b.distance);

  // minimum spanning tree (MST) as constellation backbone; start with closest star to cursor
  connected.add(0);

  while (connected.size < constellationStars.length) {
    let minDistance = Infinity;
    let bestConnection = null;

    for (const connection of possibleConnections) {
      const [i, j] = connection.indices;

      if (
        (connected.has(i) && !connected.has(j)) ||
        (connected.has(j) && !connected.has(i))
      ) {
        if (connection.distance < minDistance) {
          minDistance = connection.distance;
          bestConnection = connection;
        }
      }
    }

    if (bestConnection) {
      const [i, j] = bestConnection.indices;
      connections.push(bestConnection);
      connected.add(i);
      connected.add(j);
      starConnections.set(i, starConnections.get(i) + 1);
      starConnections.set(j, starConnections.get(j) + 1);
    } else {
      break;
    }
  }

  // allow additional decorative lines with smaller distance
  const additionalConnections = possibleConnections.filter((connection) => {
    const [i, j] = connection.indices;

    if (
      connections.some(
        (c) =>
          (c.indices[0] === i && c.indices[1] === j) ||
          (c.indices[0] === j && c.indices[1] === i)
      )
    )
      return false;

    return (
      starConnections.get(i) < maxConnectionsPerStar &&
      starConnections.get(j) < maxConnectionsPerStar &&
      connection.distance < maxDistance * 0.8
    );
  });

  // sort by preference score; + number of connections, - distance, - distance to mouse
  additionalConnections.sort((a, b) => {
    const [i1, j1] = a.indices;
    const [i2, j2] = b.indices;

    const aMouseDistance =
      (a.stars[0].distanceToMouse + a.stars[1].distanceToMouse) / 2;
    const bMouseDistance =
      (b.stars[0].distanceToMouse + b.stars[1].distanceToMouse) / 2;

    const aScore =
      (starConnections.get(i1) + starConnections.get(j1)) * 2 -
      a.distance * 0.15 -
      aMouseDistance * 0.15;
    const bScore =
      (starConnections.get(i2) + starConnections.get(j2)) * 2 -
      b.distance * 0.15 -
      bMouseDistance * 0.15;

    return bScore - aScore;
  });

  const maxAdditionalConnections = Math.floor(
    additionalConnections.length * 0.8
  );
  for (
    let i = 0;
    i < Math.min(maxAdditionalConnections, additionalConnections.length);
    i++
  ) {
    const connection = additionalConnections[i];
    const [starI, starJ] = connection.indices;

    connections.push(connection);
    starConnections.set(starI, starConnections.get(starI) + 1);
    starConnections.set(starJ, starConnections.get(starJ) + 1);
  }

  // draw constellation lines
  connections.forEach((connection) => {
    const [star1, star2] = connection.stars;
    const line = document.createElement("div");
    line.className = "constellation-line";

    const deltaX = star2.pixelX - star1.pixelX;
    const deltaY = star2.pixelY - star1.pixelY;
    const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
    const angle = (Math.atan2(deltaY, deltaX) * 180) / Math.PI;

    line.style.width = distance + "px";
    line.style.left = star1.pixelX + "px";
    line.style.top = star1.pixelY + "px";
    line.style.transform = `rotate(${angle}deg)`;

    document.body.appendChild(line);
    constellationLines.push(line);

    setTimeout(() => {
      line.classList.add("active");
    }, 10);
  });
}

window.addEventListener("resize", () => {
  generateStars();

  constellationLines.forEach((line) => {
    if (line.parentNode) {
      line.parentNode.removeChild(line);
    }
  });
  constellationLines.length = 0;
});
