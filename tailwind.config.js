/** @type {import('tailwindcss').Config} */
module.exports = {
     content: [
          "./app/**/*.{js,ts,jsx,tsx,mdx}",
          "./components/**/*.{js,ts,jsx,tsx,mdx}",
     ],
     theme: {
          extend: {
               fontFamily: {
                    heading: [ "Inter", "sans-serif" ],
                    body: [ "Inter", "sans-serif" ],
               },
          },
     },
     plugins: [ require( "daisyui" ) ],
     daisyui: {
          themes: [
               "light",
               "dark",
          ],
     },
};
