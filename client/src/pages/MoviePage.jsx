/* ======================================================
    Lab 9 - MoviePage.jsx (completed)
====================================================== */

import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import SearchBar from "../components/SearchBar";
import MovieGrid from "../components/MovieGrid";

const API_KEY = import.meta.env.VITE_OMDB_API_KEY;

export default function MoviePage({ loggedInUser, setLoggedInUser }) {
    const [searchTerm, setSearchTerm] = useState("batman");
    const [movies, setMovies] = useState([]);
    const [watchlist, setWatchlist] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");
    const navigate = useNavigate();

    useEffect(() => {
        fetchMovies("batman");
        fetchWatchlist();
    }, []);

    async function fetchMovies(query) {
        try {
            setIsLoading(true);
            setError("");

            const url =
                `https://www.omdbapi.com/?s=${encodeURIComponent(query)}&apikey=${API_KEY}`;

            const response = await fetch(url);
            const data = await response.json();

            if (data.Response === "True") {
                setMovies(data.Search);
            } else {
                setMovies([]);
                setError(data.Error || "No movies found.");
            }
        } catch (err) {
            setMovies([]);
            setError("Failed to fetch movies.");
        } finally {
            setIsLoading(false);
        }
    }

    function handleSearch(newSearchTerm) {
        setSearchTerm(newSearchTerm);
        fetchMovies(newSearchTerm);
    }

    // TODO 21: fetchWatchlist
    async function fetchWatchlist() {
        try {
            const response = await fetch("http://localhost:3001/api/watchlist", {
                credentials: "include",
            });

            if (response.ok) {
                const data = await response.json();
                setWatchlist(data);
            }
        } catch (err) {
            setError("Could not load your watchlist.");
        }
    }

    // TODO 22: handleLogout
    async function handleLogout() {
        try {
            const response = await fetch("http://localhost:3001/api/logout", {
                method: "POST",
                credentials: "include",
            });

            if (response.ok) {
                setLoggedInUser(null);
                setWatchlist([]);
                navigate("/");
            }
        } catch (err) {
            setError("Logout failed. Please try again.");
        }
    }

    // TODO 23: addToWatchlist
    async function addToWatchlist(movie) {
        try {
            const response = await fetch("http://localhost:3001/api/watchlist", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify(movie),
            });

            const data = await response.json();

            if (response.ok) {
                fetchWatchlist();
            } else {
                setError(data.message || "Could not add movie.");
            }
        } catch (err) {
            setError("Could not add movie.");
        }
    }

    // TODO 24: removeFromWatchlist
    async function removeFromWatchlist(imdbID) {
        try {
            const response = await fetch(
                `http://localhost:3001/api/watchlist/${imdbID}`,
                {
                    method: "DELETE",
                    credentials: "include",
                }
            );

            if (response.ok) {
                fetchWatchlist();
            } else {
                setError("Could not remove movie.");
            }
        } catch (err) {
            setError("Could not remove movie.");
        }
    }

    return (
        <main className="moviePage">
            <header className="topBar">
                <div>
                    <h1>Welcome, {loggedInUser}!</h1>
                    <p>Search OMDb and save movies to your personal watchlist.</p>
                    <p>Current search: {searchTerm}</p>
                </div>
                <button onClick={handleLogout}>Logout</button>
            </header>

            <SearchBar searchTerm={searchTerm} onSearch={handleSearch} />

            {isLoading && <p>Loading movies...</p>}
            {error && <p className="message">{error}</p>}

            <MovieGrid movies={movies} onAdd={addToWatchlist} />

            <section className="card">
                <h2>Your Watchlist</h2>
                {watchlist.length === 0 ? (
                    <p>No saved movies yet.</p>
                ) : (
                    <ul className="watchlist">
                        {watchlist.map((movie) => (
                            <li key={movie.imdbID}>
                                <span>{movie.Title} ({movie.Year})</span>
                                <button onClick={() => removeFromWatchlist(movie.imdbID)}>
                                    Remove
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </main>
    );
}
