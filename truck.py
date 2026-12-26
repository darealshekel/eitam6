"""Generate the second vehicle game mode from installed local engine assets."""
import unreal as u
assets=u.EditorAssetLibrary
path='/Game/Run/Trail'
if not assets.does_asset_exist(path):
    factory=u.BlueprintFactory()
    factory.set_editor_property('parent_class',assets.load_blueprint_class('/Game/VehicleTemplate/Blueprints/BP_VehicleAdvGameMode'))
    bp=u.AssetToolsHelpers.get_asset_tools().create_asset('Trail','/Game/Run',u.Blueprint,factory)
    u.BlueprintEditorLibrary.compile_blueprint(bp)
mode=assets.load_blueprint_class(path)
vehicle=assets.load_blueprint_class('/Game/VehicleTemplate/Blueprints/OffroadCar/BP_VehicleAdvOffroadCar')
assert mode and vehicle
u.get_default_object(mode).set_editor_property('default_pawn_class',vehicle)
assert assets.save_asset(path,False)
u.log('EILAT: Trail mode saved')
