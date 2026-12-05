Commands

Prereq: Npm installed on computer
- npm install -g @angular/cli@17

Angular CLI (command line interface)
- ng new my-app (create new application)
- ng serve (run app)

----- 
gen notes from class slides

frameworks for large clients (single page, more efficient)
- angular
- react 
- vue.js

Angular strucuture
- model-view-controler
- view: 
    - two-way data binding with html
    - css
- model + control
    - typescript

Usage
- angular is near the heavy side, react is a lighter alternative that doesn't scale as well
- lightest is just html/css/js of course
- Angular's usual home is large, long-lived apps with big teams, such as enterprise dashboards, internal tools and banking or admin systems. There, forcing everyone to write code the same way is worth the extra setup." 

----
Various files around codebase

I will edit
- src/: application code with main, index, etc
- notes/readme.md: 

I will likely never edit
    Angular/Typescript config
    - angular.json: CLI settings
    - tsconfig.json: Typescript compiler settings
    - tsconfig.app.json: building on base for app
    - tsconfig.spec.json: building on for unit tests

    NPM
    - package.json: dependencies for entire build, e.g: Angular
    - package-lock.json: Allows people to npm install dependencies
    - node_modules/: the installed packages used by dependencies (summarized into build settings with package-lock)

    other
    - .git, gitignore, gitattributes, edisotconfig, vscode 

outside of src folder, you'll likely only use npm install [package] which automatically edits package.json 

----

Components, pages, services
- generating components/pages is done through the CLI 

e.g.
npx ng generate component components/navbar 
npx ng g c pages/home
npx ng g service services/data

(don't try to do this by hand)

importing
- app component files remain at root of app/ as they're the routers
- each component/page has it's own html/css/spec(testing)/ts(imports) file
    - to use other components, import them in the ts file
    - e.g. appcomponent.html would need to import the navbar, main, etc.
    - what the component is called is based on the "selector" field