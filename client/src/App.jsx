import { useEffect, useState } from "react";

function App() {
    const [connected, setConnected] = useState(false);

    useEffect(() => {
        fetch("/api/health")
            .then(response => response.json())
            .then(data => {
                setConnected(data.ok);
            })
            .catch(() => {
                setConnected(false);
            });
    }, []);

    return (
        <div>
            <nav>
                <h2>BlogCraft</h2>

                <span style={{
                    color: connected ? "green" : "red"
                }}>
                    {connected ? "● API Connected" : "● API Disconnected"}
                </span>
            </nav>

            <h1>Welcome to BlogCraft</h1>
            <p>Your blogging platform.</p>
        </div>
    );
}

export default App;