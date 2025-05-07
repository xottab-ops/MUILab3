import React from 'react';
import './styles/App.css';
import Gallery from './components/Gallery';
import Navbar from "./components/Navbar";
import Content from "./components/Content";
import Footer from "./components/Footer";

function App() {
    return (
        <div>
            <Navbar active="1" />
            <Gallery />
            <Content />
            <Footer />
        </div>
    );
}

export default App;