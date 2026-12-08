import {withApollo} from "react-apollo";
import {connect} from "react-redux";
import React, {Component} from 'react';
import {injectIntl} from "react-intl";
import {httpCall} from '../../utils/httpCall';
import RaisedButton from "material-ui/RaisedButton";
import Grid from '@material-ui/core/Grid';
import Input from '@material-ui/core/Input';
import Typography from '@material-ui/core/Typography';
import {getIn} from "../../utils";
import Box from '@material-ui/core/Box';


class ImportBikeParkingPage extends Component{

    constructor(props) {
        super(props);
        this.state = {
            file: "",
            errors :[],
            result : ""
        };
        this.fileReader = new FileReader();
        this.handleOnChange = this.handleOnChange.bind(this);
        this.handleOnSubmit = this.handleOnSubmit.bind(this);
    }

     handleOnChange(e){
        this.setState({["file"]:e.target.files[0]});
    }

    handleOnSubmit(e){
        e.preventDefault();

        if(this.state.file !== ""){
            this.fileReader.onload = (event) => {
                const csvOutput = event.target.result;
                const tiamatBaseUrl = window.config.tiamatBaseUrl.substring(0, window.config.tiamatBaseUrl.indexOf("graphql"));
                const url = tiamatBaseUrl + "bike_parking/bike_parking_sync_import_csv";

                const bodyFormData = new FormData();
                bodyFormData.append('file', csvOutput);

                bodyFormData.append('file_name',this.state.file.name);

                const username = getIn(this.props.kc, ['tokenParsed', 'preferred_username'], '');
                bodyFormData.append('user', username);

                httpCall(
                    url,
                    {
                        method: 'post',
                        headers: {
                            "Authorization": "Bearer " + localStorage.getItem("ABZU::jwt"),
                            "Content-Type": "multipart/form-data; charset=utf-8"
                        },
                        data: bodyFormData
                    }).then(response=>{
                        console.log("response =>", response)
                        this.setState({result:"import démarré"});
                    }).catch(error =>{
                        this.setState({errors:error});
                    });
            };
            this.fileReader.readAsText(this.state.file);
        }
    }


    render(){

        const {intl:{formatMessage}} = this.props;
        const isSubmitDisabled = this.state.file === "";

        return(
          <div>
            <Grid container spacing={2} style={{ padding: 20 }}>
              <Grid item xs={12} style={{ textAlign: 'center' }}>
                <Typography variant="h4">{formatMessage({id: 'import_bike_parking'})}</Typography>
              </Grid>
              <Grid item md={6} xs={12} style={{ margin: 'auto', textAlign: 'center' }}>
                <Input
                    id={"upload_csv_bike_parking"}
                    type={"file"}
                    accept={".csv"}
                    onChange={this.handleOnChange}
                />
              </Grid>
              <Grid item md={6} xs={12} style={{ margin: 'auto', textAlign: 'center' }}>
                <RaisedButton
                    style={{marginTop: 10, marginLeft: 5, transform: 'scale(0.9)'}}
                    label={formatMessage({id: 'upload_bike_parkings_file_submit'})}
                    onClick={(event) => {
                        this.handleOnSubmit(event);
                    }}
                    primary={true}
                    disabled={isSubmitDisabled}
                />
                {isSubmitDisabled ?
                  <Box style={{ marginTop: 10 }}>
                    <Typography style={{ color: 'orangered' }}>{formatMessage({id: 'is_missing_file_for_import'})}</Typography>
                  </Box>
                  : null
                }
              </Grid>
            </Grid>

                {this.state.errors && this.state.errors.length > 0 && this.state.errors.map(error => alert(error.message))}

                {this.state.result && this.state.result.length > 0 && alert(this.state.result)}


            </div>
        );
    }
}


const mapStateToProps = state => ({
    kc: state.roles.kc
});

export default withApollo(connect(mapStateToProps)(injectIntl(ImportBikeParkingPage)));


