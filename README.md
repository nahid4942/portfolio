https://nahid4942.github.io/portfolio/ link 

## 3D Portfolio City (`city.html`)

A drivable low-poly city built from the same portfolio data as `index.html`.

- **Districts = sections.** Every section switched on in the admin **Sections** tab becomes a district, in the same order. Custom sections work too: each `Title | Description | Link` line becomes a building.
- **Buildings = entries.** Projects, demos, research, datasets, skills, courses, testimonials, metrics, GitHub repositories, Codeforces and LeetCode each become a building. Downtown always holds the HQ, Blog, Portfolio and Contact buildings.
- **Height means something.** GitHub repo towers grow with commit count (log scale). Projects grow with tech-stack size, skills with tag count, and Codeforces/LeetCode with rating and problems solved.
- **Garage doors and screens.** Drive up to a garage door: it rolls open and the big screen in front of the building shows the details. Press `E` to open the main link.
- **Park inside.** Drive through the open door into the garage bay and stop: the camera swings to the screen so you can read it. Reverse out to drive on.
- **Fuel.** The tank drains as you drive (boosting burns more). Stop beside a pump at a ⛽ station to refuel. With an empty tank the car only crawls, and `R` tows you to the nearest station.
- **Service Center.** A district with a ☕ drive-thru café (each coffee gives a short boost: acceleration, top speed or fuel economy) and 🅿 My Garage, where a turntable lets you pick a car (sedan, sports coupe, SUV, pickup, camper van, taxi) and paint. `V` opens the same menu anywhere. Your car, fuel and night setting are saved in localStorage.
- **City life.** Pedestrians walk, jog, walk dogs, chat, check their phones and sit on benches and café chairs. They jump out of the way of your car.
- **Night mode.** `N` (or 🌙) switches to night: lit windows, street lamps, glowing signs, headlights, stars and a moon.
- **Admin control.** In **Sections**, the "City:" dropdown sets a district's building style (offices, glass towers, skyscrapers, shops, houses). The highlight color sets the district color. New content appears in the city on the next visit, with no rebuild needed.
- **Live data.** Portfolio content comes from the Apps Script backend (`data.js`). GitHub, Codeforces and LeetCode stats are fetched in the visitor's browser. GitHub commit counts are cached for 6 hours in localStorage to stay inside the API rate limit.

Code lives in `city/`: `sectors.js` (data to districts), `world.js` (layout and geometry), `textures.js` (canvas signs and screens), `people.js` (pedestrians), `main.js` (driving, fuel, services, night, cameras, HUD). Three.js r171 is vendored in `city/vendor/` (MIT).
