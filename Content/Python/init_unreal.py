import unreal as u

if "-game" in u.SystemLibrary.get_command_line().lower().split():
    import eilat_game
    eilat_game.start()
