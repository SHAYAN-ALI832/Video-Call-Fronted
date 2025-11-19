import { useEffect } from "react";
import { useNavigate } from "react-router";
import Logoutbutton from "../Components/Logout";
import Chat from "../pages/Chat";
import React from "react";
import Video from '../pages/Videochat'
import Alluser from "../Components/Alluser";

function Home() {
  const navigate = useNavigate();

  useEffect(() => {
    const isAuth = localStorage.getItem("auth");
    if (!isAuth) {
      navigate("/login");
    }
  }, [navigate]);

  return (

    <div>
       <h1>Welcome Home!</h1>
   <Logoutbutton />
   {/* <Chat/> */}
   <Alluser />
   {/* <Video/> */}
    </div>
  
 


  );
}

export default Home;
