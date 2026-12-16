https://nahid4942.github.io/portfolio/ link 

## 3D Portfolio City (`city.html`)

A drivable low-poly city built from the same portfolio data as `index.html`.

- **Districts = sections.** Every section switched on in the admin **Sections** tab becomes a district, in the same order. Custom sections work too: each `Title | Description | Link` line becomes a building.
- **Buildings = entries.** Projects, demos, research, datasets, skills, courses, testimonials, metrics, GitHub repositories, Codeforces and LeetCode each become a building. Downtown always holds the HQ, Blog, Portfolio and Contact buildings.
- **Height means something.** GitHub repo towers grow with commit count (log scale). Projects grow with tech-stack size, skills with tag count, and Codeforces/LeetCode with rating and problems solved.
- **Garage doors and screens.** Drive up to a garage door: it rolls open and the big screen in front of the building shows the details. Press `E` to open the main link.
- **Admin control.** In **Sections**, the "City:" dropdown sets a district's building style (offices, glass towers, skyscrapers, shops, houses). The highlight color sets the district color. New content appears in the city on the next visit, with no rebuild needed.
- **Live data.** Portfolio content comes from the Apps Script backend (`data.js`). GitHub, Codeforces and LeetCode stats are fetched in the visitor's browser. GitHub commit counts are cached for 6 hours in localStorage to stay inside the API rate limit.

Code lives in `city/`: `sectors.js` (data to districts), `world.js` (layout and geometry), `textures.js` (canvas signs and screens), `main.js` (driving, cameras, HUD). Three.js r171 is vendored in `city/vendor/` (MIT).
